# Security policy

This is a personal project: a training and food diary that keeps its data in the owner's own database. Sign-in is with Google and, by default, anyone with a Google account can register. Hevy access is read-only unless writing is explicitly switched on (off by default).

## Reporting a vulnerability
Please **do not open a public issue**. Use GitHub's private vulnerability reporting:
[Report a vulnerability](https://github.com/alessiopalomba/app-ghisa/security/advisories/new).
You should get an answer within a few days.

## Secrets
No secret is stored in this repository. The Hevy API key and database credentials live only in GitHub Actions
secrets and in local, git-ignored `.env` files. If you ever find one in the code or history, report it as above.
