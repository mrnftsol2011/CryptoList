# CryptoList

[Лаба 1](lab1.md)  [Лаба 2](lab2.md)  [Лаба 3](lab3.md)

[Лаба 1★](lab1-star.md)  [Лаба 2★](lab2-star.md)  [Лаба 3★](lab3-star.md)

## Лаба 0

[CryptoList](https://github.com/mrnftsol2011/CryptoList) - навайбкоженый проектик, список криптовалют с заметками. Можно добавить монету, изменить запись или удалить её.

Фронт на HTML, CSS и JS. Список загружается через `GET /api`, новые монеты добавляются через `POST /api`. [Сервер на Node.js](api/server.js) хранит всё в [таблице coins](init.sql) в PostgreSQL.

<img width="739" height="415" alt="image" src="screens/meme.png" />

## Запуск

На винде нужен Docker Desktop с Linux-контейнерами. Порты 80 и 443 должны быть свободны. Для первого запуска нужен интернет. Из папки проекта в PowerShell запускаю

~~~powershell
.\start.ps1
~~~

Скрипт сам создаёт пароли и сертификат, поднимает базу, две копии апи и nginx. На Linux с Docker Compose и OpenSSL можно выполнить `sh prepare.sh`, затем `docker compose up -d --build --wait`.

Открываю [https://localhost](https://localhost). Браузер может предупредить о самоподписанном сертификате. На свежей базе список пустой. Добавляю монету, обновляю страницу и проверяю, что она осталась.

~~~powershell
curl.exe -4 --cacert keys/cert.pem https://localhost/api
~~~

## Как повторить проверки

Для сайта хватает Docker. Для скриптов ниже у меня стоят Node.js 24 и Git for Windows. Команды запускаю по одной, пока проект работает. Из ZIP тоже всё запускается, даже демо отката. Для деплоя из Actions нужен Git.

| Лаба | Что запустить |
|---|---|
| 0 | `node api-check.js` добавляет, меняет и удаляет тестовую запись |
| 1 | `node check.js` на время останавливает A и проверяет ответы B |
| 2 | `.\bench.ps1` сравнивает сборки. [Проверка сети и тома](lab2.md) |
| 2★ | [Перезапуск базы](lab2-star.md), затем `.\load.ps1` для нагрузки |
| 3 | [Запуски Actions](https://github.com/mrnftsol2011/CryptoList/actions) и [деплой из Git](lab3.md) |
| 3★ | В Git Bash из папки проекта — `bash rollback.sh demo`. Обе копии апи на время отключатся |

Остановка — `docker compose down`. Для следующего запуска с теми же данными сохраняю `.env` и том базы.

## Проверка

Добавил BTC, ETH и SOL. У временной записи изменил заметку, обновил страницу и проверил, что новый текст сохранился. Потом удалил эту запись. Второй раз добавить BTC не получилось, сервер вернул `409` из-за ограничения `UNIQUE` на тикер (тикер — это код, по которому биржа узнаёт монету, например биткоин — BTC, эфириум — ETH и т. д.).

![Список монет](screens/list.png)

После [обновления страницы](screens/reload.png) остались три монеты. Сверил со списком в базе.

~~~powershell
docker compose exec -T db psql -U coins -c "SELECT id, name, ticker, note FROM coins ORDER BY id"
~~~

![Результат запроса](screens/state.png)
