"""Собирает английскую страницу en/index.html из index.html. Запуск: python3 tools/build-en.py
Правишь русский текст — поправь пару здесь. Если пара не нашлась или осталась кириллица, скрипт остановится."""
import os, re
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
h = open(f'{R}/index.html', encoding='utf-8').read()
S = 'https://perasperadastranew.github.io/mantis/'
h = re.sub(r'<!--.*?-->', '', h, flags=re.S).replace('/* пока грузится 3D, экран закрыт: шаветка раскрывается вместе с загрузкой */\n', '')
T = [
 ('Продуктовый сайт-концепт складной шаветки Mantis. 3D-модель раскрывается, разрезает экран и разбирается на четыре детали по прокрутке. Буквы можно резать курсором или пальцем, модель можно повернуть и раскрыть вручную. Тёмно-оливковый, бумажный и фисташковый цвета.', 'Product site for Mantis, a folding straight razor concept. As you scroll, the 3D model opens, cuts the screen and comes apart into four pieces.'),
 ('Концепт складной шаветки Mantis. Листай: бритва режет экран, раскрывается, разбирается на детали и бреет пену.', 'Mantis is a folding straight razor concept. Scroll and it cuts the screen, opens, comes apart and shaves the foam.'),
 ('Листай: бритва режет экран, раскрывается, разбирается на детали и бреет пену.', 'Scroll and the razor cuts the screen, opens, comes apart and shaves the foam.'),
 ('Mantis — складная шаветка', 'Mantis, a folding razor'),
 ('Сразу к модели', 'Skip to the model'), ('MNTS, в начало', 'MNTS, back to start'), ('aria-label="Разделы"', 'aria-label="Sections"'),
 ('Жест', 'Gesture'), ('Устройство', 'Parts'), ('data-t="Срез">Срез<', 'data-t="Slice">Slice<'), ('data-t="Модель">Модель<', 'data-t="Model">Model<'), ('aria-label="Модель"', 'aria-label="Model"'),
 ('aria-label="Звук"', 'aria-label="Sound"'), ('data-t="Заказать">Заказать<', 'data-t="Order">Order<'),
 ('Один жест,', 'One gesture,'), ('>и&nbsp;форма<', '>and the shape<'), ('>меняется<', '>changes<'),
 ('Сложенная Mantis умещается в&nbsp;137&nbsp;мм. Раскрытая вытягивается до&nbsp;254&nbsp;мм, почти вдвое.', 'Folded, Mantis fits into 137&nbsp;mm. Open, it&nbsp;stretches to&nbsp;254&nbsp;mm, almost twice as long.'),
 ('Складная шаветка.<br>Форма взята у&nbsp;передней лапы богомола.', 'A folding straight razor.<br>Shaped after a mantis foreleg.'),
 ('Листай, и&nbsp;она раскроется', 'Scroll and it opens'), ('Загрузить ещё раз', 'Load again'), ('Трёхмерная модель шаветки Mantis', '3D model of the Mantis razor'),
 ('Рукоять стоит на&nbsp;месте, движется только лезвие. За&nbsp;полоборота оно встаёт с&nbsp;рукоятью в&nbsp;одну линию.', 'The handle stays still. Only the blade moves, and half a&nbsp;turn brings the two into one line.'),
 ('>Бросок<', '>Strike<'),
 ('Удар лапы богомола длится от&nbsp;60 до&nbsp;290&nbsp;миллисекунд. Лезвие выходит так&nbsp;же коротко: одна дуга вокруг одной оси.', 'A mantis strike lasts 60 to 290&nbsp;milliseconds. The blade comes out just as directly: one arc around one axis.'),
 ('>Разобрана<', '>Taken apart<'),
 ('<dt>Лезвие</dt>', '<dt>Blade</dt>'), ('132,8 × 26,8 × 4,2 мм', '132.8 × 26.8 × 4.2 mm'), ('Сатинированный металл, гравировка MNTS', 'Satin metal, engraved MNTS'),
 ('Втулка', 'Bushing'), ('Ø 12,1 × 4,9 мм', 'Ø 12.1 × 4.9 mm'), ('Встречает ось с&nbsp;лицевой стороны', 'Meets the axle from the front'),
 ('<dt>Рукоять</dt>', '<dt>Handle</dt>'), ('137 × 32 × 12,7 мм', '137 × 32 × 12.7 mm'), ('Цельный корпус с&nbsp;пазом, куда уходит кромка', 'One solid body with a slot for the edge'),
 ('Полая ось</dt>', 'Hollow axle</dt>'), ('Ø 12,1 × 11,5 мм', 'Ø 12.1 × 11.5 mm'), ('Вокруг неё поворачивается лезвие', 'The blade turns around it'),
 ('>В разрезе<', '>Cross section<'),
 ('Рукоять цельная, внутри узкий паз. Кромка лежит в&nbsp;нём, пока бритва сложена. Так&nbsp;же голень богомола прижата к&nbsp;бедру.', 'The handle is one piece with a narrow slot inside. The edge rests there while the razor is folded, the way a&nbsp;mantis keeps its tibia against the femur.'),
 ('>Сатин вдоль<', '>Satin along<'), ('>всей кромки<', '>the whole edge<'), ('Риски шлифовки идут в&nbsp;одну сторону, и&nbsp;блик тянется по&nbsp;лезвию сплошной полосой.', 'The grind runs in one direction, so light travels down the blade as&nbsp;a&nbsp;single streak.'),
 ('>Гравировка</span><span class="sl">у&nbsp;шарнира<', '>Engraved</span><span class="sl">at the hinge<'), ('Вырез в&nbsp;рукояти оставляет буквы на&nbsp;виду, даже когда бритва сложена.', 'A notch in the handle keeps the letters in view even when the razor is folded.'),
 ('Сквозь ось', 'Through the axle'),
 ('Разрежь надпись', 'Cut the lettering'), ('Надпись, которую можно разрезать', 'Lettering you can cut'), ('Проведи по буквам, и они разрежутся.', 'Drag across the letters to cut them.'), ('Курсором или&nbsp;пальцем', 'With cursor or&nbsp;finger'),
 ('data-t="Плакат">Плакат<', 'data-t="Poster">Poster<'), ('data-t="Собрать">Собрать<', 'data-t="Restore">Restore<'),
 ('Природа и механизм', 'Nature and mechanism'), ('<s>У Mantis</s>', '<s>Mantis</s>'), ('<s>У богомола</s>', '<s>The insect</s>'),
 ('<b>Рукоять</b>', '<b>Handle</b>'), ('<b>Бедро</b>', '<b>Femur</b>'), ('<b>Лезвие</b>', '<b>Blade</b>'), ('<b>Голень</b>', '<b>Tibia</b>'), ('<b>Шарнир</b>', '<b>Hinge</b>'), ('<b>Сустав</b>', '<b>Joint</b>'),
 ('Широкая, матовая. Принимает лезвие в&nbsp;паз', 'Broad and matte. Takes the blade into its slot'), ('Широкое, с&nbsp;шипами. Принимает голень', 'Broad and spined. Takes the tibia'),
 ('Изогнутое, шлифованное. Сложено в&nbsp;рукоять', 'Curved and ground. Folds into the handle'), ('Изогнутая, острая. В&nbsp;покое прижата к&nbsp;бедру', 'Curved and sharp. Rests against the femur'),
 ('Полая ось. Раскрывает лезвие до&nbsp;180°', 'A hollow axle. Opens the blade to&nbsp;180°'), ('Выбрасывает голень вперёд', 'Throws the tibia forward'),
 ('aria-label="Бритьё"', 'aria-label="Shaving"'), ('<b>Гладко</b>', '<b>Smooth</b>'),
 ('Листай, и&nbsp;бритва снимет пену сама. Или&nbsp;проведи по&nbsp;ней&nbsp;рукой.', 'Scroll and the razor clears the foam. Or take it in&nbsp;your own hand.'),
 ('Шаветкой бреют под&nbsp;углом около 30° к&nbsp;коже, по&nbsp;росту волос, короткими движениями.', 'A straight razor is held at about 30° to the skin and moved with the grain in short strokes.'),
 ('Намылить снова', 'Lather again'), ('Капли сходят с гравировки', 'Drops run off the engraving'), ('Поворот и раскрытие', 'Turning and opening'),
 ('>Одна ось,<', '>One axis,<'), ('>две плоскости<', '>two planes<'), ('Богомол на раскрытом лезвии', 'A mantis on the open blade'),
 ('По-гречески «мантис»&nbsp;— прорицатель. Богомола назвали так за&nbsp;сложенные перед собой лапы: кажется, что он&nbsp;молится.', 'In Greek, mantis means a&nbsp;seer. The insect got the name for the forelegs it holds folded, as if in prayer.'),
 ('>Три угла,<', '>Three angles,<'), ('>одна форма<', '>one shape<'), ('Прижата, приоткрыта, раскрыта. Изгиб лапы читается в&nbsp;каждом положении.', 'Drawn in, half open, extended. The curve of the leg holds in every position.'),
 ('>Раскрытие<', '>Opening<'), ('>Цвет<', '>Colour<'), ('Фисташка', 'Pistachio'), ('Кость', 'Bone'), ('Графит', 'Graphite'), ('Терракота', 'Terracotta'),
 ('>Гравировка</label>', '>Engraving</label>'), ('Твоё имя', 'Your name'), ('Потяни модель, чтобы повернуть', 'Drag the model to turn it'), ('Управлять наклоном', 'Control by tilting'),
 ('Концепт, форма и&nbsp;ролики: Никита&nbsp;Крыщенко. Шорт-лист DPA&nbsp;2026.', 'Concept, form and footage: Nikita&nbsp;Kryshchenko. DPA&nbsp;2026 shortlist.'),
 ('Чехол из&nbsp;двух половин. Они сходятся по&nbsp;срезу, поэтому застёжка не&nbsp;нужна.', 'A case in two halves. They meet along a cut, so it needs no&nbsp;clasp.'), ('Снаружи кожа, внутри войлок в&nbsp;цвет бритвы.', 'Leather outside, felt inside in the colour of the razor.'), ('Чехол', 'Case'),
 ('Сайт, 3D и&nbsp;чехол: Perasperadastra, школа и&nbsp;студия дизайна.', 'Site, 3D and case: Perasperadastra, design school and&nbsp;studio.'),
 ('Mantis&nbsp;— концепт. Партию запустим, когда наберём 300&nbsp;броней. Размеры сняты с&nbsp;3D-модели.', 'Mantis is a concept. We start the first batch at&nbsp;300&nbsp;reservations. Dimensions are taken from the 3D model.'), ('Кейс на&nbsp;Dprofile', 'Case on Dprofile'),
 ('>Наверх<', '>Back to top<'), ('>Твоя за<', '>Yours for<'), ('Забрать такую за $100', 'Get this one for $100'),
 ('Бронь Mantis', 'Reserve a Mantis'), ('Гравировка, +$10', 'Engraving, +$10'), ('>В&nbsp;комплекте<', '>In the box<'), ('Бритва и&nbsp;чехол', 'Razor and case'), ('>Раскрытая<', '>Open length<'), ('254&nbsp;мм</dd>', '254&nbsp;mm</dd>'), ('>Бронь<', '>Ticket<'), ('>Гравировка</dt>', '>Engraving</dt>'), ('Без имени', 'No name'),
 ('Это концепт. Запустим первую партию, когда наберём 300&nbsp;броней. Сейчас платить не&nbsp;нужно.', 'This is a concept. We start the first batch at&nbsp;300&nbsp;reservations. Nothing to&nbsp;pay now.'), ('Забронировать', 'Reserve'), ('>Талон<', '>Your ticket<'), ('>отрезан<', '>is cut<'),
 ('Осталось отправить его нам. Сообщение уже составлено, нажми «Отправить» в&nbsp;Telegram.', 'Now send it to us. The message is written, just press Send in&nbsp;Telegram.'), ('Открыть Telegram', 'Open Telegram'), ('Сохранить талон', 'Save the ticket'),
 ('Плакат из твоих срезов', 'A poster made of your cuts'), ('Плакат: разрезанная надпись, бритва Mantis и число срезов', 'Poster: cut lettering, the Mantis razor and the number of cuts'), ('Впиши имя', 'Add a name'), ('Имя на плакате', 'Name on the poster'), ('Сохранить', 'Save'), ('Закрыть', 'Close'),
]
h = h.replace('<html lang="ru">', '<html lang="en">').replace('href="en/index.html" lang="en" hreflang="en" title="English version">EN<', 'href="../index.html" lang="ru" hreflang="ru" title="Русская версия">RU<')
h = h.replace(f'<link rel="canonical" href="{S}">', f'<link rel="canonical" href="{S}en/">').replace(f'og:url" content="{S}"', f'og:url" content="{S}en/"').replace('ru_RU', 'en_US').replace('media/share.jpg', 'media/share-en.jpg')
for ru, en in T:
    if ru not in h: raise SystemExit(f'нет строки: {ru[:80]}')
    h = h.replace(ru, en)
h = re.sub(r'(href|src|poster)="(?=(?:fonts/|media/|style\.css|three\.min|model\.js|bits\.js|app\.js))', r'\1="../', h)
rest = re.findall(r'[^<>"]*[А-Яа-яЁё][^<>"]*', h.replace('Русская версия', ''))
if rest: raise SystemExit(f'осталась кириллица: {rest}')
os.makedirs(f'{R}/en', exist_ok=True)
h = h.replace('<script src="cut.js">', '<script src="../cut.js">')
open(f'{R}/en/index.html', 'w', encoding='utf-8').write(re.sub(r'\n\s*\n+', '\n', h))
print('en/index.html готов')
