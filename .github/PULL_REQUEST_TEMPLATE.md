<!-- Pull request template: the checklist below is the single source of truth for the project. -->

## Summary
<!-- Briefly describe the changes and the context -->

## Verification
<!-- List the commands or checks that were run -->

## Pull request checklist
- [ ] The related issue is linked (`Closes #<number>` in the description)
- [ ] `npx vitest run` passes (new tests are included in the coverage)
- [ ] `npm run lint`: 0 errors / 0 warnings
- [ ] `npm run build`: OK
- [ ] Visible texts are translated (fr and en)
- [ ] Newly exported sources are documented (JSDoc)
- [ ] The branch is up to date with `main`
