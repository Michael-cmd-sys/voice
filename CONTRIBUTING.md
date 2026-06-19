# Contributing to Voice

This project follows professional engineering standards to ensure reproducibility, maintainability, and clear communication of scientific results.

## Conventional Commits

We use the [Conventional Commits](https://www.conventionalcommits.org/) specification for all commit messages. This allows us to automate the generation of our changelog and maintain a clean project history.

### Commit Format

`type(optional-scope): description`

**Common Types:**
- `feat`: A new feature (e.g., `feat(lab): add tqdm progress bar`)
- `fix`: A bug fix (e.g., `fix(core): resolve audio clipping at 48kHz`)
- `docs`: Documentation changes (e.g., `docs(math): formalize STFT derivation`)
- `refactor`: Code change that neither fixes a bug nor adds a feature
- `perf`: A code change that improves performance
- `test`: Adding missing tests or correcting existing tests
- `chore`: Changes to the build process or auxiliary tools and libraries

## Automated Releases & Changelog

We use `standard-version` to manage versioning and changelog generation.

To update the changelog and bump the version:
```bash
bun run release
```

This command will:
1. Review all commits since the last release.
2. Bump the version in `package.json` based on the commit types (e.g., `feat` = minor bump).
3. Update `CHANGELOG.md` with the new entries.
4. Create a new git tag for the release.

## Research Workflow

1. **Hypothesize**: Identify an area for improvement in the enhancement engine.
2. **Implement**: Apply changes in `/enhancement-lab/core`.
3. **Benchmark**: Run the evaluation harness in `/enhancement-lab/eval` on the full VoiceBank-DEMAND set.
4. **Document**: Update `MATHEMATICS.md` if the underlying algorithms changed.
5. **Commit**: Use a conventional commit message to describe the result.
