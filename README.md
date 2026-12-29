# Mantis — складная шаветка

Сайт: https://perasperadastranew.github.io/mantis/

Лендинг концепта Mantis. Статический сайт без сборки: открой `index.html` или запусти `npm start`.

## Файлы

- `index.html`, `style.css` — разметка и стили
- `app.js` — сцены, прокрутка, 3D, звук, резка букв, плакат
- `bits.js` — частицы надреза. Шесть вариантов: `shards`, `ribbon`, `dust`, `sparks`, `strips`, `hairs`. Выбранный задан в `app.js`, переменная `bitKind`
- `model.js` — геометрия бритвы, сжатая `tools/pack-model.py`. Лишние треугольники убирает `tools/simplify-model.mjs`
- `three.min.js` — three.js r188, только нужные классы. Пересобрать: `npm i && npm run three`
- `media/` — ролики и их первые кадры, `fonts/` — Astra Forma

## Где что менять

- Время ударов на первом экране: `HIT1`, `HIT2`, наклон бритвы: `RAKE`, замах и инерция: `aim` и `swing`
- Позы бритвы по прокрутке: `KA` (первая часть) и `KB` (модель). Единица — высота экрана

## Заказ

Талон `#order` в `index.html`, логика в `app.js`, раздел «заказ». Цена: `PRICE`, гравировка: `ENGRAVE`, куда уходит бронь: `OTG`. Цена ещё написана в кнопках и в финале `index.html`. Прямая ссылка: `/#order`.

## Авторы

Концепт и модель: [кейс на Dprofile](https://dprofile.ru/case/197411/mantis-ai-koncept-savetki). three.js распространяется по лицензии MIT.

Звуки: `media/sound.mp3`, сгенерированы в Higgsfield (Mirelo SFX), нарезает `tools/sounds.py`. Грузятся только после нажатия кнопки звука.

## Английская версия

`en/index.html` собирается из `index.html`: `python3 tools/build-en.py`. Пары строк лежат внутри скрипта. Строки, которые рисует код, — `L(ru, en)` в `app.js`.
