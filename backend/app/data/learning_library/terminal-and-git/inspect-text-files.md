## Choose the operation you need

Listing a directory tells you **what is there**. Reading a file tells you **what it contains**. Searching a file shows you **where matching text appears**. These are separate operations. The commands in this lesson inspect files without modifying their contents.

| Goal | Bash | PowerShell |
| --- | --- | --- |
| List current directory | `ls` | `Get-ChildItem` |
| Read the README | `cat README.md` | `Get-Content README.md` |
| Show matching lines and their numbers | `grep -n 'check' README.md` | `Select-String -Path README.md -Pattern 'check' -CaseSensitive` |

## Worked example

Use the file below as the `README.md` in the `lab` folder from the previous lesson. Save it in your practice project.

```text
Study Lab
Run the check before submitting.
If the check fails, read the output and check the setup again.
Review the notes afterward.
```

From `lab`, read the README with the command for your shell. Then run the search command from the table. It finds lines **2** and **3**. Bash prints those two lines with a number and a colon at the start. PowerShell displays the corresponding file, line number, and text.

Line 3 contains `check` twice, so there are **two matching lines and three occurrences**. A search result that displays lines is answering a different question than a count of occurrences.

## Check the assumptions behind the output

- Paths still resolve from your working directory. If you run the search inside `docs`, use `../README.md`.
- The commands above use case-sensitive matching. With the sample file, searching for `Check` instead of `check` returns no matches.
- Both search commands interpret the pattern as a regular expression by default. To treat input as literal text, use Bash’s `grep -F` or PowerShell’s `Select-String -SimpleMatch`. A pattern with a period, such as `setup.md`, is a useful case because a period has special meaning in regular expressions.

## Revision

- **Recall:** Which operation is best when you need the location of a setting in a long README? Search for its name and include line numbers.
- **Recall:** How can a search return one matching line with several occurrences? All matches can appear within the same line.
- **Common mistake:** Treating “no matches” as proof the file has no relevant content. Verify the file path, case settings, and search pattern first.
