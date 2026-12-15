# AGENTS.md

Retningslinjer for agenter (og mennesker) som jobber i Matteland. Prosjektstruktur står i README.md, og regler for
presentasjoner står i CLAUDE.md.

## Branching policy

```
feature/12-balansert-klaninndeling ─┐
feature/13-mapper ──────────────────┼─▶ dev ─▶ main
feature/14-sabotasje ───────────────┘
```

| Branch | Rolle | Hva kan merges inn |
| --- | --- | --- |
| `main` | Produksjon. Vercel publiserer herfra. | Bare `dev`, via pull request, og bare når alle checks er grønne |
| `dev` | Samler ferdige endringer før de går til produksjon | Feature-brancher, via pull request |
| `feature/<issue>-<kort-beskrivelse>` | Én branch per issue | – |

### Regler

- Hver issue får sin egen feature-branch, med navn `feature/<issue-nummer>-<kort-beskrivelse>`, f.eks.
  `feature/15-velg-tema`.
- Lag feature-branchen fra oppdatert `dev`:
  `git fetch origin && git switch -c feature/15-velg-tema origin/dev`
- En feature-branch merges bare inn i `dev`, aldri direkte inn i `main`. Åpne pull requesten mot `dev`.
- Bare `dev` kan merges inn i `main`, og bare når alle checks på pull requesten har passert.
- Ingen direkte push eller force-push til `main`. `main` og `dev` kan ikke slettes.
- Henvis til issuen i pull requesten (`#15`).
- Slett feature-branchen når den er merget inn i `dev`.

### Pull requester og issues for agenter

- **Commit og push selv.** Når en endring er ferdig, committer agenten den på feature-branchen med en beskrivende
  commit-melding som henviser til issuen (`Refs #15`), og pusher branchen til GitHub, uten å vente på at brukeren ber
  om det. Filer som ikke hører til endringen (f.eks. lokale endringer i `package-lock.json`) blir ikke med.
- **Ikke opprett pull requester automatisk.** Brukeren vil se gjennom koden selv før det lages en pull request. Etter
  push spør agenten om den skal åpne en pull request mot `dev`, og oppretter den bare når brukeren ber om det.
- Agenter merger ikke pull requester uten at brukeren ber om det.
- **Sett issuen til ferdig når pull requesten er merget inn i `dev`.** Nøkkelord som `Closes #15` lukker bare issuen
  når pull requesten går mot `main`, så agenten lukker issuen selv (som fullført) så snart pull requesten er merget inn
  i `dev`, og setter status til «Done» hvis issuen ligger i et prosjektbrett.
- **Slett feature-branchen når pull requesten er merget inn i `dev`.** Agenten sletter den både på GitHub
  (`git push origin --delete feature/15-velg-tema`) og lokalt (`git branch -d feature/15-velg-tema`), uten å vente på at
  brukeren ber om det.

### Slik håndheves det på GitHub

- **Regelsett `main`:** krever pull request, blokkerer sletting og force-push, og krever at disse checkene er grønne:
  - `Vercel`: forhåndsvisningen bygges uten feil
  - `branch-regler`: pull requesten kommer fra `dev`
- **Regelsett `dev`:** blokkerer sletting og force-push.
- **Workflow `.github/workflows/branch-regler.yml`:** sjekker hver pull request. Mot `main` må kilden være `dev`, og
  mot `dev` må kilden være en feature-branch (`feature/<issue>-…`).

Kommer det flere checks senere, f.eks. bygg eller lint i GitHub Actions, skal de også legges inn som påkrevde i
regelsettet for `main`.
