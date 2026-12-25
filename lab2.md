# Лаба 2. Docker

[Dockerfile.bad](api/Dockerfile.bad) · [Dockerfile](api/Dockerfile) · [compose.yaml](compose.yaml)

В первом варианте использовал полный образ `node:24`, оставил запуск от root и копировал весь проект до `npm install`. Из-за этого даже после правки одной строки в `server.js` зависимости устанавливались заново.

Во втором варианте взял `node:24-alpine` и зафиксировал образ по SHA-256. Зависимости устанавливаются через `npm ci --omit=dev` на отдельном этапе. В рабочий образ копируются `node_modules`, `server.js` и `ticker.js`. Лишние файлы исключены через [.dockerignore](api/.dockerignore). Сервер работает от пользователя `node`. Проверка `/health` обращается к таблице `coins`.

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

Чтобы проверить сохранность записей, пересоздал контейнер PostgreSQL и сравнил результаты двух запросов.

~~~powershell
docker compose exec -T db psql -U coins -Atc 'select id,ticker from coins order by id'
docker compose up -d --no-deps --force-recreate --wait db
docker compose exec -T db psql -U coins -Atc 'select id,ticker from coins order by id'
~~~

До и после пересоздания получил одинаковый список:

~~~text
1|BTC
2|ETH
3|SOL
~~~

Данные сохранились в томе `cryptolist_coins`. В [init.sql](init.sql) есть только создание таблицы.

![Контейнеры и записи в базе](screens/state.png)

## 2★. Восстановление и нагрузка

При запуске API ждут готовности базы через `depends_on` с условием `service_healthy`. За перезапуск контейнеров отвечает `restart: unless-stopped`.

Я остановил процесс PostgreSQL внутри контейнера. Если остановить сам контейнер командой `docker compose stop`, Docker оставит его выключенным.

~~~powershell
docker inspect -f '{{.RestartCount}}' cryptolist-db-1
docker compose exec -T -u postgres db pg_ctl -D /var/lib/postgresql/data -m fast stop
docker inspect -f '{{.RestartCount}}' cryptolist-db-1
curl.exe -4 --cacert keys/cert.pem -i https://localhost/api
~~~

Счётчик перезапусков вырос с 0 до 1. В первом опыте через 844 мс API уже ответил `200`, во втором — через 880 мс. Это время до первой проверки. Точную длительность простоя измерить не удалось.

Для проверки лимитов запустил [load.ps1](load.ps1). Восемь клиентов шесть секунд читали список с отдельной копии API напрямую, чтобы не срабатывал лимит nginx.

| CPU | Память | Ответов 200 | Ошибок |
|---|---:|---:|---:|
| 0,05 | 24 МиБ | 170 | 8 |
| 0,05 | 192 МиБ | 441 | 0 |
| 0,5 | 192 МиБ | 10 554 | 0 |

При 24 МиБ процесс завершился с кодом 137, Docker показал `OOMKilled=true`. После увеличения памяти ошибки исчезли, но при 0,05 CPU счётчик `nr_throttled` дошёл до 65. При 0,5 CPU он составил 10. Для каждой копии API оставил 0,5 CPU и 192 МиБ.

![docker stats и cpu.stat](screens/load.png)
