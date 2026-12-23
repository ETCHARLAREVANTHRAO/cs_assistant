## The terminal, shell, and working directory

A **terminal** is the interface where you enter commands and read their output. A **shell**, such as PowerShell or Bash, interprets those commands and runs programs. Each running shell has a **working directory**. Commands use it as their starting point when you give them a relative path.

An **absolute path** starts from a filesystem root. For example, `C:\Users\alex\lab\README.md` is absolute on Windows, and `/home/alex/lab/README.md` is absolute in a typical Linux home folder. A **relative path** starts from the working directory. The path `docs/setup.md` points to different places when you change your working directory.

| Path component | Meaning |
| --- | --- |
| `.` | The current directory |
| `..` | The parent directory |
| `docs/setup.md` | The file `setup.md` inside the current directory’s `docs` folder |
| `../README.md` | The file `README.md` one directory above the current directory |

PowerShell and Bash both accept the forward-slash relative paths used in this lesson. In Windows-native absolute paths you will commonly see backslashes.

## Worked example

Create this disposable layout inside an empty practice directory, using a file manager or your editor:

```text
lab/
├── README.md
├── docs/
│   └── setup.md
└── Study Notes/
```

1. Open a terminal in `lab` and run `pwd`. The output is the full directory path. In PowerShell, `pwd` is an alias for `Get-Location`.
2. Run `ls` to list the directory. PowerShell uses `Get-ChildItem` for listing, and its `ls` alias is available on Windows.
3. Run `cd docs`, then `pwd`. The working directory now ends in `lab/docs` on Bash, or `lab\docs` on Windows PowerShell.
4. From `docs`, resolve `../README.md` in two steps. First `..` moves the path back to `lab`. Then `README.md` names the file in `lab`. Referring to this path does not, by itself, change the shell’s working directory.
5. Run `cd '../Study Notes'`. The single quotes let the shell pass the text as one argument. Verify the result with `pwd`.

## A useful failure to understand

From `docs`, the paths `./README.md` and `../README.md` refer to different locations. The first looks for a README inside `docs`. The second points to the README at the project root. If a command reports that it cannot find a file, first run `pwd`, then resolve each path segment from left to right.

A path can refer to a file or a directory. `cd` changes directories, so `cd ../README.md` fails even when the README exists.

## Revision

- **Recall:** What changes when you run `cd`? The shell’s working directory changes. The files stay where they were.
- **Recall:** Why can the same relative path refer to two files in different commands? Each command resolves it from the working directory it inherits.
- **Common mistake:** Adding quotes only around the last word of a name with spaces. Quote the full path you want the shell to pass as one argument.
- **Habit:** Before using an unfamiliar path in a command that modifies files, verify the working directory and inspect the destination.
