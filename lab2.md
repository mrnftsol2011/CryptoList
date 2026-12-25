# Лаба 2. Docker

[Dockerfile.bad](api/Dockerfile.bad) ㅤ [Dockerfile](api/Dockerfile) ㅤ [compose.yaml](compose.yaml)

В первом варианте использовал полный образ `node:24`, оставил запуск от root и копировал всю папку апи до `npm install`. Из-за этого даже после правки одной строки в `server.js` зависимости устанавливались заново.

Во втором варианте взял `node:24-alpine` и зафиксировал образ по SHA-256. Зависимости устанавливаются через `npm ci --omit=dev` на отдельном этапе. В рабочий образ копируются `node_modules`, `server.js` и `ticker.js`. Лишние файлы убрал через [.dockerignore](api/.dockerignore). Сервер работает от пользователя `node`. Проверка `/health` обращается к таблице `coins`.

## Размер и время пересборки

~~~powershell
.\bench.ps1
docker compose exec -T a whoami
~~~

Команда `whoami` вернула `node`. [Скрипт](bench.ps1) собрал оба образа, добавил одну строку комментария в копию `server.js` и повторил сборку.

| Образ | Размер, МБ | Пересборка 1 | Пересборка 2 |
|---|---:|---:|---:|
| bad | 1636,3 | 2,504 с | 2,561 с |
| good | 246,7 | 1,274 с | 1,276 с |

Сначала второй вариант собирался даже чуть дольше первого. В логе было видно, что при каждой правке кода заново выполнялся `apk upgrade`. Перенёс эту команду выше `COPY server.js ticker.js .`. После этого Docker стал брать из кеша и обновление пакетов, и установку зависимостей.

![Вывод сборки](screens/build-time.png)

## Сети и данные

Nginx подключён к сети `public`, PostgreSQL — к `private`. Только у двух экземпляров API есть доступ к обеим сетям.

~~~powershell
docker compose exec -T db pg_isready -U coins
docker compose exec -T front nc -w 2 db 5432
$ip = docker inspect cryptolist-db-1 --format '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}'
docker compose exec -T front nc -w 2 $ip 5432
~~~

База принимала подключения. В контейнере `front` команда `nc` вернула `bad address 'db'`. Поэтому я повторил проверку по IP. Подключиться тоже не удалось, код выхода — 1.

Пересоздал контейнер PostgreSQL и сравнил, что было в базе до и после.

~~~powershell
docker compose exec -T db psql -U coins -Atc 'select id,ticker from coins order by id'
docker compose up -d --no-deps --force-recreate --wait db
docker compose exec -T db psql -U coins -Atc 'select id,ticker from coins order by id'
~~~

До и после получил те же три строки — `1|BTC`, `2|ETH` и `3|SOL`. Данные остались в томе `cryptolist_coins`. В [init.sql](init.sql) есть только создание таблицы.

![Контейнеры, whoami, проверка сети и записи до и после пересоздания БД](screens/database.png)

## Вывод

Правил одну строчку в апи, а Docker заодно обновлял пакеты и ставил зависимости по новой. Когда разобрался с кешем, на пересборку стало уходить примерно 1,3 секунды вместо 2,5. На одной сборке разница небольшая, а за день, когда постоянно что-то правишь и перезапускаешь, уже набегает.

[Лаба 2★](lab2-star.md)
