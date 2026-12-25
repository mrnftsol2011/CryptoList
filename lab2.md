# Лаба 2. Docker

[Dockerfile.bad](api/Dockerfile.bad) ㅤ [Dockerfile](api/Dockerfile) ㅤ [compose.yaml](compose.yaml)

В первой лабе у меня уже было две копии апи. Для обеих нужен один и тот же Node.js с одинаковыми зависимостями, отличаются только порт и буква в ответе. Поэтому собрал один образ и запускаю из него два контейнера. Для nginx и Postgres взял готовые образы.

## Что поменял в Dockerfile

Сначала собрал самый простой вариант, который вообще запускается.

~~~dockerfile
FROM node:24
WORKDIR /app
COPY . .
RUN npm install
CMD ["node","server.js"]
~~~

В первом варианте использовал полный образ `node:24`, оставил запуск от root и копировал всю папку апи до `npm install`. Из-за этого даже после правки одной строки в `server.js` зависимости устанавливались заново.

Во втором варианте взял `node:24-alpine` и зафиксировал образ по SHA-256. Зависимости устанавливаются через `npm ci --omit=dev` на отдельном этапе. В рабочий образ копируются `node_modules`, `server.js` и `ticker.js`. Лишние файлы убрал через [.dockerignore](api/.dockerignore). Сервер работает от пользователя `node`. Проверка `/health` обращается к таблице `coins`.

Больше всего на пересборку влияет порядок команд. У меня получилось два этапа. На первом для установки пакетов достаточно двух файлов — [package.json](api/package.json) и [package-lock.json](api/package-lock.json).

~~~dockerfile
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
~~~

Второй этап начинается с чистого образа Alpine с Node. Обновляю пакеты BusyBox, удаляю npm и npx, потом забираю готовые зависимости с первого этапа.

~~~dockerfile
COPY --from=dependencies /app/node_modules ./node_modules
COPY server.js ticker.js .
ENV PORT=3000
USER node
~~~

Теперь если я меняю, например, проверку тикера в `ticker.js`, файлы с зависимостями остаются прежними. Docker использует готовый слой с `npm ci`. Если же добавить зависимость и обновить lock-файл, этот слой соберётся заново.

Ещё в папке апи лежит `test.js`. Он нужен в [третьей лабе](lab3.md), а при запуске сервера не используется. В финальный образ я его не копирую. Локальный `node_modules` тоже исключил, чтобы при сборке на винде пакеты с компьютера случайно не уехали в Linux-контейнер.

## Размер и время пересборки

~~~powershell
.\bench.ps1
docker compose exec -T a whoami
~~~

Команда `whoami` вернула `node`. [Скрипт](bench.ps1) собрал оба образа, добавил одну строку комментария в копию `server.js` и повторил сборку.

Сравнивал только пересборки после изменения кода. При первой сборке на время влияет ещё и то, какие образы уже есть на компьютере. Поэтому в каждом замере сначала собираю оба варианта, потом правлю копию файла во временной папке и снова запускаю `docker build` с теми же тегами. Комментарий каждый раз разный, в самом проекте после проверки ничего не меняется.

| Образ | Размер, МБ | Пересборка 1 | Пересборка 2 |
|---|---:|---:|---:|
| bad | 1636,3 | 2,504 с | 2,561 с |
| good | 246,7 | 1,274 с | 1,276 с |

Сначала второй вариант собирался даже чуть дольше первого. В логе было видно, что при каждой правке кода заново выполнялся `apk upgrade`. Перенёс эту команду выше `COPY server.js ticker.js .`. После этого Docker стал брать из кеша и обновление пакетов, и установку зависимостей.

В первом замере размер смотрел через `docker image inspect`. Получил 1 636 340 529 и 246 695 541 байт. В таблице перевёл в десятичные МБ. Разница примерно в 6,6 раза. Ускорение пересборки поскромнее, примерно вдвое. Переход на Alpine хорошо виден по размеру, а эффект от перестановки команд — по строкам `CACHED` в логе.

![Вывод сборки](screens/build-time.png)

## Как поднимаю всё вместе

На чистой копии сначала запускаю [start.ps1](start.ps1), он создаёт пароли и сертификат. Когда они уже есть, из корня проекта хватает одной команды.

~~~powershell
docker compose up -d --build --wait
~~~

~~~text
cryptolist-db-1      PostgreSQL 16.6
cryptolist-a-1       Node.js, порт 3001
cryptolist-b-1       Node.js, порт 3002
cryptolist-front-1   nginx, порты 80 и 443
~~~

Хотя в Dockerfile стоит `PORT=3000`, Compose переопределяет его для каждого контейнера. У меня это же значение читает и проверка здоровья апи. Если бы я зашил в неё 3000, оба сервера могли бы нормально работать на своих портах, а Docker всё равно считал бы их недоступными.

Сначала Postgres проходит `pg_isready`. Потом у A и B проверяется `/health`. Там выполняется `SELECT 1 FROM coins LIMIT 1`. Даже если я ещё не добавил ни одной монеты, запрос выполнится успешно. А если таблицы вообще нет, проверка не пройдёт. Только после готовности обеих копий запускается nginx.

## Сети и данные

Nginx подключён к сети `public`, PostgreSQL — к `private`. Только у двух экземпляров API есть доступ к обеим сетям.

~~~powershell
docker compose exec -T db pg_isready -U coins
docker compose exec -T front nc -w 2 db 5432
$ip = docker inspect cryptolist-db-1 --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'
docker compose exec -T front nc -w 2 $ip 5432
~~~

Сначала получил `nc: bad address 'db'`. Это говорит только о том, что `front` не смог найти имя `db`. Поэтому через `docker inspect` посмотрел адрес базы. В этом запуске он был `172.20.0.2`. По IP подключение тоже не прошло, код выхода — 1. При этом `pg_isready` вернул `accepting connections`, а на сайте список загружался. Значит, сама база работала и через апи до неё можно было достучаться.

### Проверка с двух сторон

У `nc` по IP получилась пустая строка и код выхода 1. Чтобы было видно, что происходит с соединением, повторил опыт на отдельной копии проекта `clproof31`. На этот раз взял один IP базы и попробовал подключиться к нему из двух разных контейнеров.

Для обеих попыток использовал один и тот же Node из образа апи. Через `--network container:...` дал временному контейнеру сетевое окружение сначала A, потом фронта. Так я смог проверить соединение из сети nginx, не устанавливая туда дополнительные пакеты.

~~~powershell
$ip = docker inspect (docker compose ps -q db) --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'
$image = docker inspect (docker compose ps -q a) --format '{{.Image}}'
foreach ($service in 'a','front') {
    $id = docker compose ps -q $service
    Write-Output "TCP from $service to ${ip}:5432"
    docker run --rm --network "container:$id" $image node -e "
        const s = require('node:net').connect(5432, '$ip')
        s.setTimeout(2500)
        s.on('connect', () => { console.log('connected'); s.end() })
        s.on('timeout', () => {
            console.log('connection timeout (2500 ms)')
            s.destroy()
            process.exitCode = 1
        })
        s.on('error', e => { console.log(e.code); process.exitCode = 1 })
    "
    Write-Output "exit: $LASTEXITCODE"
}
~~~

В этой копии адрес базы был `172.23.0.2`. Из A получил `connected`, а со стороны фронта за 2,5 секунды подключиться так и не получилось. Порт и IP в обоих случаях одинаковые.

![Подключение из сетей A и front](screens/connection.png)

## Куда деваются монеты при пересоздании базы

В [compose.yaml](compose.yaml) подключил том `coins` к `/var/lib/postgresql/data`. Сначала добавил монеты через сайт. На пустой базе сравнивать было бы бессмысленно, в обоих случаях получил бы пустой список.

Пересоздал контейнер PostgreSQL и сравнил, что было в базе до и после.

~~~powershell
docker compose exec -T db psql -U coins -Atc 'select id,ticker from coins order by id'
docker compose up -d --no-deps --force-recreate --wait db
docker compose exec -T db psql -U coins -Atc 'select id,ticker from coins order by id'
~~~

Взял `--force-recreate`, потому что при обычном `restart` Docker запустил бы тот же контейнер. С `--no-deps` меняю только базу, а `--wait` позволяет сразу после запуска повторить запрос. В выводе оставил ID и тикер, чтобы было видно, что у каждой монеты остался тот же номер.

До и после получил те же три строки — `1|BTC`, `2|ETH` и `3|SOL`. Данные остались в томе `cryptolist_coins`. В [init.sql](init.sql) есть только создание таблицы.

Поэтому для обычной остановки использую `docker compose down` без `-v`. Если удалить и том, при следующем запуске Postgres создаст пустую таблицу, а мои заметки уже не вернутся.

![Контейнеры, whoami, проверка сети и записи до и после пересоздания БД](screens/database.png)

### А если удалить контейнер совсем?

На отдельном стенде `clproof31` я записал в пустую базу BTC и ETH с разными заметками. В этот раз остановил базу и удалил именно контейнер через `docker rm`. Перед удалением и после запуска сравнил ID контейнера, имя тома и строки в таблице.

~~~powershell
function Show-Database {
    $db = docker compose ps -q db
    docker inspect $db --format 'Container: {{.Id}}'
    docker inspect $db --format '{{range .Mounts}}{{if .Name}}Volume: {{.Name}} -> {{.Destination}}{{end}}{{end}}'
    docker compose exec -T db psql -U coins -Atc 'select id,ticker,note from coins order by id'
}

Show-Database
$db = docker compose ps -q db
docker compose stop db
docker rm $db
docker compose up -d --no-deps --wait db
Show-Database
~~~

| Что сравнил | До удаления | После запуска |
|---|---|---|
| Начало ID контейнера | `b5ce1f57ef0f` | `868fc5c17509` |
| Том | `clproof31_coins` | `clproof31_coins` |
| BTC, id 1 | before rm | before rm |
| ETH, id 2 | second row | second row |

Новый контейнер подхватил старый том. Потом запросил `/api` через nginx и получил `200` от A. Обе заметки пришли и в JSON.

![Удаление базы как контейнера, новый ID и ответ апи](screens/volume.png)

## Вывод

Правил одну строчку в апи, а Docker заодно обновлял пакеты и ставил зависимости по новой. Когда разобрался с кешем, на пересборку стало уходить примерно 1,3 секунды вместо 2,5. На одной сборке разница небольшая, а за день, когда постоянно что-то правишь и перезапускаешь, уже набегает.

[Лаба 2★](lab2-star.md)
