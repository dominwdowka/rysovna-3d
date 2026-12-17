# Rýsovna 3D

Česká aplikace pro převod jednoduchých náčrtů na otočné 3D díly a promítání. Obsahuje pět školních modelů. Pro běžný provoz nepotřebuje API klíč.

## Spuštění

1. Rozbal celý ZIP. Ve Windows spusť **Spustit.cmd**. Během práce nech malé okno otevřené. Po ukončení ho zavři.
2. Pokud chceš pracovat čistě v prohlížeči, otevři **dist/index.html** v Chromu, Edge nebo Firefoxu. Funguje i bez připojení k internetu.
3. Kliknutím na číslo školního dílu zobrazíš jeho model. Tlačítko **Tři průměty** ukáže nárys, půdorys a bokorys zleva. V nabídce **Bokorys** jsou další pohledy.

## Vlastní předloha

- Zkopíruj obrázek, klikni do okna aplikace a stiskni Ctrl + V. Můžeš také přetáhnout PNG, JPEG, BMP nebo WebP do okna. Z PDF pořiď výřez.
- Pro jeden plochý náčrt použij tmavý uzavřený obrys na čistém pozadí. Příloha **priklad.png** je vhodná na první pokus. Modrá ukazuje materiál. Bílá místa uvnitř zůstanou prázdná. Pokud se zachytily kóty nebo pozadí, vyber uzavřenou plochu kliknutím, uprav citlivost nebo zvol ruční obkreslení.
- Uveď délku vodorovně na předloze a tloušťku vysunutí v milimetrech. Zvol, zda se díváš shora nebo zepředu. Jednoduchý převod vytvoří díl se stejným průřezem po celé tloušťce.
- Při ručním kreslení vyznač postupně rohy obrysu. Klávesa Shift zarovná další roh. **Další obrys** dovolí přidat otvor uvnitř dílu.
- Rozměry X, Y, Z mění měřítko celého modelu. Bez zachování poměru stran se mohou z kruhů stát elipsy. Tlačítko vedle rozměrů vrátí původní hodnoty.
- Projekt ulož jako JSON před přepnutím na jiný díl nebo před zavřením. Projekt obsahuje geometrii a rozměry bez původní fotky. Obrázek PNG slouží pro ukázku, STL pro další zpracování v mm.

## Prostorový výkres s kótami

První volbou pro známou školní předlohu je odpovídající díl z nabídky. Modely 1, 2, 3, 4 a 6 jsou připravené podle kót. Číslo v názvu souboru může vybrat předlohu za tebe. U dílu 6 se kontrolují také orientační body. Vždy ověř, že odpovídá zvolený vzor.

U nového dílu po vložení obrázku přepni **Způsob převodu** na **Prostorový výkres · Codex**.

- Při spuštění ve Windows přes Spustit.cmd potřebuješ pro přímou integraci přihlášený Codex CLI a Node.js 20 nebo novější. Spouštěč je zkusí najít i u instalace Codexu. Až po zaškrtnutí souhlasu a kliknutí na tlačítko se zmenšený obrázek předá Codexu. Platí limit a způsob účtování přihlášeného účtu. Vložené obrázky zůstávají v prohlížeči, dokud tuto možnost nezvolíš.
- Ve webové nebo samostatné HTML verzi použij **Kopírovat zadání**. Vlož jej do Codexu společně s předlohou. Zkopíruj celý výsledný JSON a vlož ho zpět v okně Rýsovny přes Ctrl + V.
- Model vzniká skládáním a odečítáním kvádrů, válců a kolmých hranolů. Složité zaoblené nebo volné plochy jsou omezené. Jediný obrázek nemusí určit skryté části. Vždy ověř rozměry a otvory podle výkresu. Průměty ukazují obrysové rozměry. Slouží ke studiu, nenahrazují kontrolovaný výrobní výkres.

## Zdrojový kód a GitHub

Tento adresář lze uložit do vlastního repozitáře. Pro jednoduchý statický web stačí obsah složky dist. GitHub Pages může tento adresář publikovat například po zkopírování souboru index.html do kořene větve s webem a výběru této větve v nastavení Pages. Do repozitáře nedávej osobní fotky, přihlašovací údaje ani neveřejné školní soubory.

Příkazy v kořenovém adresáři s Node.js 20 nebo novějším

- `node test.mjs` ověří tělesa, otvory, topologii a velikosti STL.
- `node build.mjs` sestaví samostatnou stránku do dist.
- `node local.mjs --preview` spustí statický náhled na náhodném lokálním portu.
- `node local.mjs` zpřístupní přímý převod přes lokálně nainstalovaný Codex CLI. Server poslouchá jen na 127.0.0.1. Nepublikuj ho jako službu na internetu. Na veřejném webu používej pouze statickou verzi.

Knihovna Manifold 4.0.0 je přibalená v lib pod licencí Apache 2.0. Viz lib/LICENSE. Sestavení vloží JS a WASM do stránky, odstraní samostatný export modulu a zachová licenční text. Další balíčky se neinstalují.

[Dokumentace Codex CLI](https://developers.openai.com/codex/noninteractive/) · [Manifold](https://github.com/elalish/manifold)

