# New dependency report

A GitHub Action that comments on a pull request with the figures of each dependency that it adds: stars, commits, contributors, last commit and the star history chart. The reviewer sees what the project takes on, in the pull request.

![The comment of the action: a table with astro, serde and sharp, and the star history chart of astro.](assets/comment.png)

[An example pull request](https://github.com/zhom/gitdebt-dependency-action/pull/1)

## Use

```yaml
name: Dependencies
on: pull_request
permissions:
  contents: read
  pull-requests: write
jobs:
  report:
    runs-on: ubuntu-latest
    steps:
      - uses: zhom/gitdebt-dependency-action@v1
```

The repository needs GitHub's dependency graph: Settings > Advanced Security > Dependency graph.

## Inputs

| Input | Default | |
| --- | --- | --- |
| `comment` | `true` | `false` writes the report only to the job summary |
| `max` | `20` | The most dependencies in one report |
| `token` | the token of the job | Reads the dependency changes and writes the comment |

The output `count` has the number of new dependencies.

## What it reports

- It finds new dependencies for npm, PyPI, Cargo, Go, Maven, NuGet, RubyGems and GitHub Actions. A new version of a dependency that was there before is not in the report, and neither are the packages that only a lockfile names.
- One comment stays current with the pull request. When the pull request adds nothing any more, the action removes the comment.
- A pull request from a fork gets a token that cannot write comments. The report is then in the job summary.
- The action never fails because of a dependency. It only reports.

The figures come from [gitdebt.com](https://gitdebt.com), which reads public GitHub repositories. The action sends gitdebt the names of the new packages and their repositories, and no token. If your package names are private, do not use the action.

## Star History

<a href="https://gitdebt.com/zhom/gitdebt-dependency-action?ref=readme">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.gitdebt.com/api/repos/zhom/gitdebt-dependency-action/chart.svg?theme=dark&animate=1" />
    <img alt="Cumulative GitHub stars for zhom/gitdebt-dependency-action over time" src="https://api.gitdebt.com/api/repos/zhom/gitdebt-dependency-action/chart.svg?theme=light&animate=1" />
  </picture>
</a>

## Contributors

<a href="https://gitdebt.com/zhom/gitdebt-dependency-action?ref=readme">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.gitdebt.com/api/repos/zhom/gitdebt-dependency-action/stats/contributors.svg?theme=dark&animate=1" />
    <img alt="Everyone who has landed commits in zhom/gitdebt-dependency-action, ranked by commit count" src="https://api.gitdebt.com/api/repos/zhom/gitdebt-dependency-action/stats/contributors.svg?theme=light&animate=1" />
  </picture>
</a>

## License

[MIT](LICENSE)
