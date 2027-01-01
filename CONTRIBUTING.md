# Contributing

## Report a problem

Open an [issue](https://github.com/DiegoAmorin33/escritorio-con-fisicas/issues/new/choose), in English or Spanish, with one problem per issue. Issues are public: remove private names from screenshots and from the log.

## Build

The program runs on 64-bit Windows 11. To build it you need the [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0) and, for the web tests, [Node.js](https://nodejs.org/) 24.

```
dotnet build app -c Release
```

The program is left in `app/bin/Release/net48/EscritorioFisico.exe`. To make the same ZIP that gets published, run `./tools/pack.ps1` in PowerShell; it goes to `out/`.

## Test

```
npm ci
npm run lint
npm test
dotnet test tests/app
```

GitHub runs the same checks on every pull request.

## Style

- Names and comments in English.
- JavaScript is formatted with Prettier: `npm run format`.
- One change per pull request. If it fixes an issue, write `Fixes #12` in the description.

## Translations

Spanish is the original text and also the key of each translation. The other languages are in `app/web/idioma-*.js` (`en`, `pt`, `fr`, `de`, `it`), and the web page and the Windows part share them.

To fix a translation, change only the text on the right and keep the placeholders such as `{0}`. If you add a text, add it to all five files.

## License

Contributions are published under the project's [MIT license](LICENSE).
