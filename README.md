# Passkey and social recovery

A talk by 21.gifts at BitDevs Switzerland, Socratic Seminar Lugano 5, 9 Dec 2026.

## View

https://joshuakrueger-dfx.github.io/21gifts-bitdevs-lugano/

## Pay demo

The simulated 1-cent checkout is available at:

https://joshuakrueger-dfx.github.io/21gifts-bitdevs-lugano/pay/

`pay/static-qr.svg` is the no-JavaScript and network-failure fallback.

## Controls

- Use the arrow keys or space bar to move between slides.
- Swipe on a touch screen.
- Press `F` for full screen.
- Press `O` for the overview.
- Add `#/2` to the URL to jump to slide 3 (the hash is 0-based).

## Files

- `index.html` contains the six slides.
- `deck.css` defines the presentation design.
- `reveal-adapt.css` adapts the design to reveal.js.
- `init.js` configures reveal.js.
- `pay/` contains the simulated Lightning checkout and its static QR fallback.
- `scripts/make-static-qr.mjs` regenerates the static LNURL QR fallback.
- `vendor/reveal/` contains the vendored reveal.js runtime and license.
- `vendor/qrcode-generator/` contains Kazuhiko Arase's QR Code Generator (MIT).
- `img/` contains the presentation screenshots.

## License

Slide content © Joshua Krüger / 21.gifts. reveal.js is licensed under the MIT License; see `vendor/reveal/LICENSE`.
