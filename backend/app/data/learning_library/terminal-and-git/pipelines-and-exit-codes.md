## One job per command

A **pipeline** passes output from a command to the next command. The pipe operator is `|`. Put the command that produces the data first. Then add commands that filter, count, or transform it.

In Bash, familiar tools such as `grep` and `wc` pass streams of text or bytes. PowerShell cmdlets typically pass objects. `Select-String`, for example, emits match objects whose properties include the matching line and its line number. `Measure-Object` can count those objects.

## Worked example

Use the four-line `README.md` from **Read and Search Text Files**. From the practice directory, run the example for your shell.

```bash
grep -F 'check' README.md | wc -l
```

```powershell
(Select-String -LiteralPath 'README.md' -SimpleMatch -Pattern 'check' -CaseSensitive |
    Measure-Object).Count
```

Both report **2**. The search emits one result per matching line, and the counter counts those results. That gives two matching lines even though the word appears three times. In Bash, `-F` treats the pattern as literal text. In PowerShell, `-SimpleMatch` does the same and `-LiteralPath` treats the file path literally.

## A zero count has two possible causes

An **exit status** is a separate result from the text a command prints. Bash `grep` returns `0` for a match, `1` for no matches, and a higher value for errors such as a missing file. Run a direct search and inspect the status immediately:

```bash
grep -F 'missing-text' README.md
printf '%s\n' "$?"
```

With the practice file, this prints `1`. Consider what happens if you give the original pipeline a filename that does not exist. `grep` can print an error to standard error while `wc` counts zero lines and succeeds. The default Bash pipeline status comes from the last command. Bash’s `set -o pipefail` changes that rule to surface a failing stage. Use it deliberately and account for `grep` returning `1` on no matches.

In PowerShell, inspect the search directly if the count seems wrong. An existing readable file with no matches yields no match objects. A missing path produces a path error. For a native executable run from PowerShell, `$LASTEXITCODE` holds its exit code. For PowerShell commands, read the error and inspect the result appropriate to that command.

## Revision

- **Recall:** Why count after searching? It leaves the search stage responsible for deciding what matches and the count stage responsible for summarizing results.
- **Common mistake:** Assuming a zero count confirms that the input was read successfully.
- **Habit:** When debugging a pipeline, run each stage separately and inspect its input, output, and errors.
