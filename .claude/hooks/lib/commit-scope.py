#!/usr/bin/env python3
"""Classify commit commands and resolve their statically visible directory changes.

Hooks share this small shell scanner so harmless text mentioning Git stays inert.
It deliberately falls back when shell syntax cannot be understood safely.
"""

import json
import os
import re
import shlex
import subprocess
import sys


def strip_heredocs(source):
    lines = source.splitlines(keepends=True)
    kept = []
    i = 0
    marker = re.compile(r"(?<!<)<<(-?)\s*(?:'([^']+)'|\"([^\"]+)\"|\\([^\s;|&]+)|([^\s;|&]+))")
    while i < len(lines):
        line = lines[i]
        i += 1
        kept.append(line)
        specs = [
            (m.group(1) == "-", next(m.group(n) for n in (2, 3, 4, 5) if m.group(n) is not None))
            for m in marker.finditer(line)
        ]
        for tabs, delim in specs:
            while i < len(lines):
                body = lines[i]
                i += 1
                if (body.lstrip("\t") if tabs else body).rstrip("\r\n") == delim:
                    break
    return "".join(kept)


PUNCTUATION = "|;&\n(){}!"
PROTECTED = {char: chr(0xE000 + i) for i, char in enumerate(PUNCTUATION)}
RESTORE = {value: key for key, value in PROTECTED.items()}


def tokenize(source):
    """Split into words, keeping quoted punctuation distinct from shell syntax.

    shlex drops quotes and lets a comment swallow its newline, so quoted or
    escaped punctuation is masked and comments are removed beforehand.
    commands() unmasks each word after it has decided where segments end.
    """
    chars = []
    quote = None
    escaped = False
    comment = False
    for char in strip_heredocs(source):
        if comment:
            if char != "\n":
                continue
            comment = False
        if escaped:
            escaped = False
            if char == "\n":
                chars.pop()  # line continuation: the shell removes both
            else:
                chars.append(PROTECTED.get(char, char))
            continue
        if char == "\\" and quote != "'":
            escaped = True
            chars.append(char)
            continue
        if quote is None and char == "#" and (not chars or chars[-1] in " \t\n;&|()"):
            comment = True
            continue
        if char in ("'", '"') and quote in (None, char):
            quote = None if quote else char
            chars.append(char)
            continue
        chars.append(PROTECTED.get(char, char) if quote else char)
    lexer = shlex.shlex("".join(chars), posix=True, punctuation_chars=PUNCTUATION)
    lexer.commenters = ""
    lexer.whitespace = " \t\r"
    lexer.whitespace_split = True
    return list(lexer)


def is_separator(token):
    return token != "!" and bool(token) and set(token) <= set(PUNCTUATION)


PREFIX = {"sudo", "env", "time", "exec", "nohup", "command", "then", "do", "else", "if", "while", "!"}
VALUE_GIT_OPTS = {"-C", "-c", "--git-dir", "--work-tree", "--namespace", "--config-env"}


def commands(tokens):
    """Yield (segment tokens, executable position) for shell command positions."""
    segment = []
    for token in tokens + [";"]:
        if is_separator(token):
            if segment:
                start = 0
                while start < len(segment):
                    word = segment[start]
                    if re.match(r"^[A-Za-z_][A-Za-z0-9_]*=", word) or word in PREFIX:
                        start += 1
                        continue
                    if word == "timeout":
                        start += 1
                        if start < len(segment) and re.match(r"^\d", segment[start]):
                            start += 1
                        continue
                    if word.startswith((">", "<")) or re.match(r"^\d+(?:>>?|<)", word):
                        start += 1
                        if start < len(segment):
                            start += 1
                        continue
                    break
                if start < len(segment):
                    yield segment, start
            segment = []
        else:
            segment.append("".join(RESTORE.get(char, char) for char in token))


def git_call(segment, start):
    if segment[start].rsplit("/", 1)[-1] != "git":
        return None
    i = start + 1
    while i < len(segment):
        value = segment[i]
        if value in VALUE_GIT_OPTS:
            i += 2
        elif value.startswith(("--git-dir=", "--work-tree=", "--namespace=", "--config-env=")):
            i += 1
        elif value.startswith("-"):
            i += 1
        else:
            return (value, segment[i + 1 :], segment[start + 1 : i])
    return None


def short_options(arg):
    """Read a short option cluster as git does: (has -a, value is the next word).

    In `-am msg` the value follows; in `-mmsg` it is the rest of the cluster.
    """
    if arg.startswith("--"):
        return False, False
    for i, char in enumerate(arg[1:], start=1):
        if char == "a":
            return True, False
        if char in "mFcCt":
            return False, i == len(arg) - 1
        if char in "Su":
            break  # optional value, always attached
    return False, False


def scope(source, depth=0):
    try:
        tokens = tokenize(source)
    except ValueError:
        return "worktree" if re.search(r"\bgit\b", source) and re.search(r"\bcommit\b", source) else "none"
    prior_add = False
    answer = "none"
    for segment, start in commands(tokens):
        call = git_call(segment, start)
        if not call:
            continue
        sub, args, _ = call
        if sub == "add":
            prior_add = True
        if sub != "commit":
            continue
        if prior_add:
            return "worktree"
        if "--" in args and args[args.index("--") + 1 :]:
            return "worktree"
        if any(a == "--pathspec-from-file" or a.startswith("--pathspec-from-file=") for a in args):
            return "worktree"
        takes_value = {"-m", "--message", "-F", "--file", "-c", "--reedit-message", "-C", "--reuse-message", "--author", "--date", "--cleanup", "--trailer", "--fixup", "--squash", "--template"}
        i = 0
        pathspec = False
        while i < len(args):
            arg = args[i]
            if arg == "--":
                break
            if re.match(r"^\d*(?:>>?|<<?)&?", arg):
                i += 1
                continue
            if arg in takes_value:
                i += 2
                continue
            if any(arg.startswith(opt + "=") for opt in ("--message", "--file", "--author", "--date", "--cleanup", "--trailer", "--fixup", "--squash", "--template")):
                i += 1
                continue
            if arg == "--all":
                return "worktree"
            if arg.startswith("-"):
                stages_all, takes_next = short_options(arg)
                if stages_all:
                    return "worktree"
                i += 2 if takes_next else 1
                continue
            pathspec = True
            i += 1
        if pathspec:
            return "worktree"
        answer = "index"
    # Recurse into a single shell -c string so wrapped commit calls are visible.
    if answer == "none" and depth == 0:
        for segment, start in commands(tokens):
            if segment[start].rsplit("/", 1)[-1] in ("bash", "sh"):
                tail = segment[start + 1 :]
                if len(tail) >= 2 and tail[0] == "-c":
                    found = scope(tail[1], depth + 1)
                    if found != "none":
                        return found
    return answer


def bulk_add(args):
    """Whether `git add` takes in the whole worktree.

    -A with a path is no wider than adding that path, so only the bare form counts.
    Redirections are not paths: `git add -A 2>/dev/null` still adds everything.
    """
    everything = False
    paths = []
    options = True
    i = 0
    while i < len(args):
        arg = args[i]
        redirect = re.match(r"^\d*(?:>>?|<)&?", arg)
        if redirect:
            i += 1 if arg[redirect.end() :] else 2
            continue
        if options and arg == "--":
            options = False
        elif options and arg.startswith("-"):
            if arg in ("-A", "--all") or (not arg.startswith("--") and "A" in arg[1:]):
                everything = True
        else:
            paths.append(arg)
        i += 1
    if any(path in (".", "./", ":/") for path in paths):
        return True
    return everything and (not paths or any(path in ("*", "..", "../") for path in paths))


def bulk(source):
    try:
        for segment, start in commands(tokenize(source)):
            call = git_call(segment, start)
            if not call:
                continue
            sub, args, _ = call
            if sub == "add" and bulk_add(args):
                return True
            if sub == "checkout":
                paths = args[args.index("--") + 1 :] if "--" in args else args
                if any(a in (".", "./", ":/") for a in paths):
                    return True
    except ValueError:
        return bool(re.search(r"\bgit\b.*\b(add|checkout)\b", source))
    return False


def directory_ops(source, depth=0):
    """Return statically known cd/-C operations before the first commit."""
    try:
        tokens = tokenize(source)
    except ValueError:
        return None
    operations = []
    for segment, start in commands(tokens):
        word = segment[start].rsplit("/", 1)[-1]
        if word == "cd":
            args = segment[start + 1 :]
            if len(args) != 1 or "$" in args[0] or "`" in args[0]:
                return None
            operations.append(["cd", args[0]])
        call = git_call(segment, start)
        if call:
            sub, _, options = call
            if sub == "commit":
                git_operations = []
                i = 0
                while i < len(options):
                    if options[i] == "-C":
                        if i + 1 >= len(options) or "$" in options[i + 1] or "`" in options[i + 1]:
                            return None
                        git_operations.append(["cd", options[i + 1]])
                        i += 2
                    else:
                        i += 1
                return operations + git_operations
        if word in ("bash", "sh") and depth == 0:
            tail = segment[start + 1 :]
            if len(tail) >= 2 and tail[0] == "-c" and scope(tail[1], 1) != "none":
                nested = directory_ops(tail[1], depth + 1)
                if nested is None:
                    return None
                return operations + nested
    return operations


def main():
    source = sys.stdin.read()
    mode = sys.argv[1] if len(sys.argv) > 1 else "scope"
    if mode == "bulk":
        print("bulk" if bulk(source) else "safe")
    elif mode == "dir":
        ops = directory_ops(source)
        print(json.dumps(ops) if ops is not None else "null")
    elif mode == "root":
        ops = directory_ops(source)
        if ops is None:
            raise SystemExit(1)
        path = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.getcwd())
        for _, value in ops:
            path = os.path.abspath(os.path.join(path, value))
            if not os.path.isdir(path):
                raise SystemExit(1)
        result = subprocess.run(["git", "-C", path, "rev-parse", "--show-toplevel"], capture_output=True, text=True)
        if result.returncode:
            raise SystemExit(1)
        print(result.stdout.strip())
    else:
        print(scope(source))


if __name__ == "__main__":
    main()
