# Glimt

Dansk quizværksted og pointquiz til Windows og macOS. Alt undtagen eksterne videolinks fungerer lokalt. Appen bruger ingen konti eller ekstern server.

## Nyt i 1.1.0

Klik på et afkrydset felt for at åbne det igen. Point bevares. Fra resultatet kan du vende tilbage til pladen. Her justerer −100 og +100 hvert hold direkte. Fortryd gælder kun point. Quizformatet er fortsat version 1.

Brug **Skærm** under spillet til at flytte vinduet til en udvidet skærm via HDMI eller AirPlay. Ved skærmdublering viser begge skærme samme indhold. Til Chromecast vælges Cast i Chrome, derefter Kilder og Cast skærm. Hele skrivebordet bliver synligt, og lyd kan blive på computeren.

## Kom i gang

Åbn **Glimt Setup 1.1.0.exe** på Windows x64 for at installere, eller start **Glimt-Portable-1.1.0.exe** direkte. Begge gemmer personlige data på computeren. På macOS skal du vælge arm64 til Apple Silicon eller x64 til Intel, åbne DMG-filen og trække Glimt til Programmer. ZIP indeholder den tilsvarende app. Mac-filerne bygges separat i GitHub Actions.

Udgaverne er uden verificeret udgiversignatur eller notarisation. Windows og macOS kan advare eller blokere dem. Kontrollér oprindelsen før brug. Der kræves ingen udviklingsværktøjer til en færdigbygget udgave.

1. Prøv **Fredagsmix** fra forsiden. Demoen oprettes i standardbiblioteket ved første start. En separat kopi ligger i `eksempler/`.
2. Vælg 1–8 hold og skriv evt. navne. Indstil lyd, animationer, fuldskærm og evt. nedtælling. Indstillingerne gemmes med det samme.
3. Klik på et pointfelt. Vis svaret med knappen eller mellemrum. Uret ændrer aldrig point eller feltstatus.
4. Brug plus og minus ved hvert hold. Klik på holdnavnet for at lægge en selvvalgt korrektion til, fx −50 skrevet som `-50`. Historik viser gældende handlinger. Fortryd fjerner den seneste. Tilbage til pladen bevarer point og lader feltet stå åbent. Afslut spørgsmål lukker feltet.
5. Pause fører til forsiden. **Genoptag spil** henter den gemte runde, også efter genstart. Der er én aktiv runde. Et nyt spil erstatter den. Nedtællingen følger væguret, også under pause.
6. Sidste felt eller **Slut spil** giver slutstillingen. Hold med samme score deler placering.

## Opret og del

Vælg **Opret ny quiz**. Skriv titel, evt. forfatter og beskrivelse. Brug pilene til at flytte en kategori og kopiikonet til at duplikere den. Klik på et felt for at ændre spørgsmål, svar og forklaring. Et felt er klar, når begge sider har tekst eller medie. Færdig går til pladen. Forhåndsvis lader dig afprøve visningen.

Vælg eller slip en fil på hver side, eller indsæt et HTTPS-videolink og klik på **Brug link**. En ny fil erstatter det eksisterende medie. Lokale medier kopieres ind i pakken. Afspilning styres med afspillerens egne knapper. YouTube forsøges vist med platformens indlejrede afspiller. Hvis indlejring afvises, kan du åbne linket eksternt efter bekræftelse. Andre videotjenester åbnes eksternt. Disse tjenester kræver internet og styrer selv lydstyrken.

**Gem** skriver til biblioteket, også ved ufærdige quizzer. **Gem som** opretter en selvstændig kopi. Ændringer gemmes desuden som en synlig kladde efter ca. ét sekund uden redigering. Brug **Eksporter** til at vælge filnavn og placering. Send kun den enkelte .quizpack. **Importer quiz** gemmer en kopi med nyt ID. **Åbn fil** giver direkte adgang til en pakke uden import. Redigering af en ekstern fil gemmes i biblioteket.

Biblioteket genindlæses ved åbning og når biblioteksvinduet får fokus igen. Brug søgning, sortering eller mappeknappen. Sletning kræver bekræftelse og bruger papirkurven. Et mappeskift i Indstillinger flytter ingen filer.

| Genvej | Funktion |
| --- | --- |
| F11 | Fuldskærm |
| Esc | Tilbage fra felt eller historik, ellers ud af fuldskærm |
| Mellemrum | Vis svar |
| Ctrl/Cmd + Z | Fortryd point |
| Ctrl/Cmd + S | Gem quiz |

## Udvikling

Brug Node.js 24 med npm og Git. Kør fra projektroden.

```sh
npm ci
npm test
npm start
```

`npm run build` typekontrollerer og genererer out og dist. `npm run smoke` starter et synligt testvindue med egne data i .smoke. Testen bruger Playwright til at gemme en quiz, eksportere og importere med billede, genstarte appen under et spil og verificere resultatet efter 25 felter. Filvælgernes destinationsvalg automatiseres i testen. Enhedstestene dækker også ugyldige arkiver, korrektion, negative point, fortrydelse og delte vindere.

### Arkitektur

- `src/main.ts` håndterer vinduet, afgrænset IPC, bibliotek, indstillinger, systemdialoger og lagring.
- `src/preload.ts` eksponerer en begrænset, typet bro til den isolerede renderer uden Node-adgang.
- `src/model.ts` rummer Zod-skemaer, mediekontrol, quizregler og spillogik. Point udledes af historikken.
- `src/archive.ts` læser og skriver ZIP samt gemmer via en synkroniseret midlertidig fil og omdøbning.
- `src/ui.tsx`, `src/media.tsx` og `src/style.css` indeholder React-skærme, mediekomponenter og layout. Centrale etiketter ligger i da. Flere tekster står stadig direkte i komponenter og dialoger.
- `src/demo.ts`, `src/tests.ts` og `src/smoke.ts` indeholder demo og test.
- `package.json`, `vite.config.mts`, `tsconfig.json` og `.github/workflows/build.yml` styrer build og distribution.

Elektrons userData-mappe ligger normalt under %APPDATA% på Windows og ~/Library/Application Support på macOS. Her ligger config.json, standardmappen Quizzer, game.json med holdsammensætning, frist, historik og feltstatus samt en separat .game-kopi af spillets quiz. Et spil skriver aldrig til sin kildepakke.

### Formatversion 1

En .quizpack er et ZIP-arkiv med ukomprimerede poster (STORE). quiz.json er UTF-8 med version, UUID, title, author, description, created og modified (UTC). Rækkefølgen i categories og cells er pladens rækkefølge. Hvert felt har points, question, answer og note. Hver side har text og valgfrit media, enten en HTTPS-adresse eller assets/images, assets/audio eller assets/video efterfulgt af UUID og filendelse. Mappe og endelse angiver medietypen. Understøttede filer er JPG/JPEG, PNG, WebP, MP3, WAV, MP4 og WebM.

Læseren kontrollerer bl.a. størrelser, offset, CRC32, filsignaturer, dataskema, referencer og dubletter. Intet udtrækkes på disken. Ekstra filer, komprimerede poster og ukendte versioner afvises. Tilføj en eksplicit migrering i decode før ændring af skemaet. Bevar tests med gamle pakker.

### Begrænsninger

- 1–30 kategorier med fem felter hver. Mange kolonner kræver vandret rulning. Store medier og lange tekster kan kræve lodret rulning.
- Højst 127 MiB anbefalet samlet indhold, højst 128 MiB arkiv og 4 MB JSON. Hele pakken behandles i hukommelsen. Store biblioteker kan give ventetid. Filsignatur garanterer ikke afspilning af alle codecs.
- Liveafspilning af alle medieformater, eksterne platforme, installation på en anden computer og macOS er ikke verificeret i den lokale Windows-test. Standardikonet fra Electron bruges til programfilen.

## Byg og udgiv

Kør den relevante kommando på det pågældende operativsystem. Filerne skrives til release/.

```sh
npm run package -- --win --x64 --publish never
npm run package -- --mac --arm64 --publish never
npm run package -- --mac --x64 --publish never
```

For offentlig distribution bør Windows-builds signeres med et kodesigneringscertifikat eller en signeringstjeneste. macOS kræver Apple Developer-medlemskab, Developer ID Application-certifikat og notarisation med Apple-legitimationsoplysninger. Konfigurer disse i en separat sikker buildproces med GitHub Secrets, fjern deaktivering af automatisk certifikatsøgning og verificer signaturerne før udgivelse. Ingen certifikater medfølger.

Opret et GitHub-repository, tilknyt det som origin, og push kildekoden inkl. package-lock.json og workflowet. Aktivér Actions. Push og pull requests bygger tre mål og gemmer installationsfiler som artifacts. Kontrollér først disse i Actions. Ved en ny version skal versionsnummeret i package.json og låsefilen følge tagget. Eksempel efter første commit og push af version 1.0.0:

```sh
git tag v1.0.0
git push origin v1.0.0
```

Et v-tag udløser efter vellykkede builds en GitHub Release med EXE, DMG og ZIP. Kun releasejobbet får skriveadgang til repository-indholdet. Slutbrugeren vælger sit operativsystem i Releases.
