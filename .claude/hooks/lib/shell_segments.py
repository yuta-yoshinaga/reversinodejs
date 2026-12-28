"""Small, deliberately non-executing shell lexer for command guard hooks."""

import os
import re
import shlex


_DELIMS = ";&|()\n"


def _heredocs(source):
    lines = source.splitlines(keepends=True)
    out = []
    i = 0
    declaration = re.compile(r"(?<!<)<<(-?)\s*(?:'([^']+)'|\"([^\"]+)\"|([^\s;&|()<>]+))")
    while i < len(lines):
        line = lines[i]
        i += 1
        out.append(line)
        specs = [(bool(m.group(1)), m.group(2) or m.group(3) or m.group(4).replace("\\", "")) for m in declaration.finditer(line)]
        for tabs, marker in specs:
            end = next((j for j in range(i, len(lines)) if (lines[j].lstrip("\t") if tabs else lines[j]).rstrip("\r\n") == marker), None)
            if end is not None:
                out.extend("\n" if lines[j].endswith("\n") else "" for j in range(i, end))
                out.append("\n" if lines[end].endswith("\n") else "")
                i = end + 1
    return "".join(out)


def _closing(source, start):
    """Return the position of the parenthesis that closes a substitution."""
    depth = 1
    quote = None
    i = start
    while i < len(source):
        c = source[i]
        if c == "\\" and quote != "'":
            i += 1
        elif quote:
            if c == quote:
                quote = None
        elif c in "'\"":
            quote = c
        elif c == "(":
            depth += 1
        elif c == ")":
            depth -= 1
            if not depth:
                return i
        i += 1
    raise ValueError("unclosed substitution")


def _prepare(source, substitutions):
    """Make the source readable for shlex. Collect the commands that a double quoted text runs."""
    source = _heredocs(source)
    out = []
    state = None
    word = False
    number = False  # the word so far is a number, which may name a file descriptor
    i = 0
    while i < len(source):
        c = source[i]
        if state == "single":
            out.append(c)
            if c == "'":
                state = None
            i += 1
            continue
        if state == "double":
            if c == "\\" and i + 1 < len(source) and source[i + 1] == "\n":
                i += 2
                continue
            if c == "\\" and i + 1 < len(source):
                # An escaped quote does not end the string.
                out.append(source[i:i + 2])
                i += 2
                continue
            if c == "`" or (source.startswith("$(", i) and not source.startswith("$((", i)):
                start = i + (1 if c == "`" else 2)
                end = source.find("`", start) if c == "`" else _closing(source, start)
                if end < 0:
                    raise ValueError("unclosed substitution")
                substitutions.append(source[start:end])
                out.append(source[i:end + 1].replace("\\", "\\\\").replace('"', '\\"'))
                i = end + 1
                continue
            out.append(c)
            if c == '"':
                state = None
            i += 1
            continue
        if c == "\\" and i + 1 < len(source) and source[i + 1] == "\n":
            i += 2
            continue
        if c == "\\" and i + 1 < len(source):
            # An escaped quote or # outside quotes is an ordinary character.
            out.append(source[i:i + 2])
            word = True
            number = False
            i += 2
            continue
        if c == "$" and i + 1 < len(source) and source[i + 1] == "'":
            # Convert ANSI quoting to a regular double quoted word for shlex.
            i += 2
            quoted = []
            while i < len(source):
                if source[i] == "\\" and i + 1 < len(source):
                    quoted.append(source[i + 1])
                    i += 2
                elif source[i] == "'":
                    i += 1
                    break
                else:
                    quoted.append(source[i])
                    i += 1
            else:
                raise ValueError("unclosed ANSI quote")
            out.append('"' + "".join(quoted).replace('"', '\\"') + '"')
            word = True
            number = False
            continue
        if c == "`":
            # What stands between the backticks is a command of its own.
            out.append("\n")
            word = False
            i += 1
            continue
        if c in "<>" and word and not number and source[i - 1] not in "<>":
            # A redirection ends the word before it: `push>log` is `push >log`.
            out.append(" ")
        number = c.isdigit() and (number or not word)
        if c == "'":
            state = "single"
            word = True
        elif c == '"':
            state = "double"
            word = True
        elif c == "#" and not word:
            while i < len(source) and source[i] != "\n":
                i += 1
            continue
        elif c in " \t\r\n" or c in _DELIMS:
            word = False
        else:
            word = True
        out.append(c)
        i += 1
    if state:
        raise ValueError("unclosed quote")
    return "".join(out)


def _lex(source, substitutions):
    """Return shell words and delimiter tokens in source order."""
    source = _prepare(source, substitutions)
    # Parentheses inside arithmetic expansions are part of a word, not shell
    # command-group delimiters. Hide just those punctuation characters.
    masked = []
    i = 0
    while i < len(source):
        if source.startswith("$((", i):
            end = source.find("))", i + 3)
            if end >= 0:
                masked.append(source[i:end + 2].replace("(", "\ue000").replace(")", "\ue001"))
                i = end + 2
                continue
        masked.append(source[i])
        i += 1
    source = "".join(masked)
    lexer = shlex.shlex(source, posix=True, punctuation_chars=";&|()\n")
    lexer.whitespace = " \t\r"
    lexer.commenters = ""
    lexer.whitespace_split = True
    raw = list(lexer)
    # Join redirection operators split by punctuation (&> and >&).
    joined = []
    i = 0
    while i < len(raw):
        if raw[i] == "&" and i + 1 < len(raw) and raw[i + 1].startswith(">"):
            joined.append("&" + raw[i + 1]); i += 2
        elif raw[i].endswith(">") and i + 2 < len(raw) and raw[i + 1] == "&":
            joined.append(raw[i] + "&" + raw[i + 2]); i += 3
        elif raw[i] == "&" and joined and joined[-1].isdigit() and i + 1 < len(raw) and raw[i + 1].isdigit():
            joined[-1] += "&" + raw[i + 1]; i += 2
        elif raw[i] == ">" and i + 1 < len(raw) and raw[i + 1] == "&" and i + 2 < len(raw):
            if joined and joined[-1].isdigit():
                joined[-1] += ">&" + raw[i + 2]
            else:
                joined.append(">&" + raw[i + 2])
            i += 3
        else:
            joined.append(raw[i]); i += 1
    # Remove redirect words and their separate targets, preserving separators.
    cleaned = []
    skip_target = False
    redirect = re.compile(r"^(?:\d*>>?|\d*<|&>)")
    for token in joined:
        if token and all(c in _DELIMS for c in token):
            cleaned.append(token); skip_target = False
        elif skip_target:
            skip_target = False
        elif redirect.match(token):
            suffix = token[redirect.match(token).end():]
            if not suffix:
                skip_target = True
        else:
            cleaned.append(token)
    return [token.replace("\ue000", "(").replace("\ue001", ")") for token in cleaned]


# Words that may stand before a command, with their options that take a value.
_PREFIXES = {
    "sudo": {"-u", "-g", "-h", "-p", "-C", "-T", "-U", "-D", "-R", "-r", "-t"},
    "env": {"-u", "-C", "-S", "--unset", "--chdir"},
    "nice": {"-n"},
    "timeout": {"-k", "-s", "--kill-after", "--signal"},
    "time": {"-f", "-o"},
    "exec": {"-a"},
    "stdbuf": {"-i", "-o", "-e"},
    "nohup": set(),
    "setsid": set(),
    "command": set(),
    "xargs": {"-a", "-d", "-E", "-I", "-L", "-n", "-P", "-s"},
}
_KEYWORDS = {"!", "{", "if", "then", "else", "elif", "while", "until", "do"}
_SHELLS = {"bash", "sh", "dash", "zsh", "ksh"}
_FIND_RUNS = {"-exec", "-execdir", "-ok", "-okdir"}


def _without_prefix(words):
    i = 0
    while i < len(words):
        name = os.path.basename(words[i])
        if words[i] in _KEYWORDS or ("=" in words[i] and not words[i].startswith("-")):
            i += 1
        elif name in _PREFIXES:
            i += 1
            while i < len(words) and words[i].startswith("-"):
                if name == "command" and words[i] in {"-v", "-V"}:
                    return []  # only looks for the command
                i += 2 if words[i] in _PREFIXES[name] else 1
            if name == "timeout":
                i += 1  # the duration
        else:
            break
    return words[i:]


def _shell_command(args):
    """Return the text that `bash -c` and the like run, or None for a script file."""
    runs_text = False
    i = 0
    while i < len(args):
        if args[i] in {"--rcfile", "--init-file"}:
            i += 2
        elif args[i].startswith("--"):
            i += 1
        elif args[i][:1] in {"-", "+"}:
            runs_text = runs_text or (args[i][0] == "-" and "c" in args[i])
            i += 2 if "o" in args[i] or "O" in args[i] else 1
        else:
            return args[i] if runs_text else None
    return None


def _cd(args, cwd):
    args = [arg for arg in args if not arg.startswith("-")]
    target = args[0] if args else "~"
    if target == "$(git rev-parse --show-toplevel)":
        top = cwd
        while not os.path.exists(os.path.join(top, ".git")):
            if top == os.path.dirname(top):
                return cwd
            top = os.path.dirname(top)
        return top
    path = os.path.abspath(os.path.join(cwd, os.path.expanduser(target)))
    return path if os.path.isdir(path) else cwd


def commands(source, cwd, depth=0):
    """Return (name, arguments, directory) of each command, in the order of the source.

    It follows cd, and looks into subshells, `bash -c`, eval, find -exec and
    command substitutions. It raises ValueError for a source that it cannot read.
    Known limits: `cd -`, `cd $VAR`, aliases, functions, script files, and
    arguments that xargs or find fills in.
    """
    if depth > 4:
        raise ValueError("nested too deeply")
    substitutions = []
    found = []
    visited = [cwd]
    outer = []  # the directories outside the open parentheses
    words = []
    for token in _lex(source, substitutions) + ["\n"]:
        if not token or any(c not in _DELIMS for c in token):
            words.append(token)
            continue
        words = _without_prefix(words)
        # The `;` that ends an -exec looks like the end of the command, so the
        # next -exec of the same find starts the words after it.
        if words and (words[0] in _FIND_RUNS or os.path.basename(words[0]) == "find"):
            run = next((i for i, word in enumerate(words) if word in _FIND_RUNS), None)
            if run is not None:
                words = _without_prefix(words[run + 1:])
        if words:
            name, args = os.path.basename(words[0]), words[1:]
            text = _shell_command(args) if name in _SHELLS else " ".join(args) if name == "eval" else None
            if name == "cd":
                cwd = _cd(args, cwd)
                visited.append(cwd)
            elif text is not None:
                found += commands(text, cwd, depth + 1)
            else:
                found.append((name, args, cwd))
        words = []
        # Adjacent delimiters arrive as one token.
        for c in token:
            if c == "(":
                outer.append(cwd)
            elif c == ")" and outer:
                cwd = outer.pop()
    # Where a substitution stands is not known here, so take each directory.
    for text in substitutions:
        for directory in dict.fromkeys(visited):
            found += commands(text, directory, depth + 1)
    return found


def git_call(args, cwd):
    """Return the directory, the subcommand and its arguments of a git command."""
    valued = {"-C", "-c", "--git-dir", "--work-tree", "--namespace", "--super-prefix", "--exec-path"}
    i = 0
    while i < len(args) and args[i].startswith("-"):
        if args[i] == "-C" and i + 1 < len(args):
            cwd = os.path.abspath(os.path.join(cwd, args[i + 1]))
        i += 2 if args[i] in valued else 1
    return cwd, args[i] if i < len(args) else "", args[i + 1:]
