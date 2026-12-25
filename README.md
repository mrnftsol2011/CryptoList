# CryptoList

[Лаба 1](lab1.md)  [Лаба 2](lab2.md)  [Лаба 3](lab3.md)

[Лаба 1★](lab1-star.md)  [Лаба 2★](lab2-star.md)  [Лаба 3★](lab3-star.md)

## Лаба 0

[CryptoList](https://github.com/mrnftsol2011/CryptoList) - навайбкоженый проектик, список криптовалют с заметками. Можно добавить монету, изменить запись или удалить её.

Страница написана на HTML, CSS и JavaScript. При добавлении монеты браузер отправляет `POST /api`, а при открытии страницы запрашивает список через `GET /api`. [Сервер на Node.js](api/server.js) хранит записи в [таблице coins](init.sql) в PostgreSQL.

<img width="739" height="415" alt="image" src="https://github.com/user-attachments/assets/ec76be15-02c2-49b8-a46e-35c265829f57" />



## Запуск

На винде нужен Docker Desktop с Linux-контейнерами и свободные порты 80 и 443. В PowerShell из папки проекта:

~~~powershell
.\start.ps1
~~~

Скрипт создаёт пароли и самоподписанный сертификат, затем запускает nginx, два экземпляра API и базу. На Linux с OpenSSL можно выполнить `sh prepare.sh` и `docker compose up -d --build --wait`.

Адрес сайта — [https://localhost](https://localhost). Браузер может предупредить о сертификате. Проверить АПИ с этим сертификатом можно так:

~~~powershell
curl.exe -4 --cacert keys/cert.pem https://localhost/api
~~~

На первом запуске список пустой. Для остановки достаточно `docker compose down`. Чтобы не потерять данные, нужно сохранить файл `.env` и том базы.

## Проверка

Добавил BTC, ETH и SOL. У временной записи изменил заметку, обновил страницу и проверил, что новый текст сохранился. Потом удалил эту запись. Второй раз добавить BTC не получилось, сервер вернул `409` из-за ограничения `UNIQUE` на тикер (тикер - это код из букв по которому биржа узнает монету, например биткоин - BTC, эфириум - ETH и тд.)

![Список монет](screens/list.png)

После [обновления страницы](screens/reload.png) остались три монеты. Для сравнения посмотрел что лежит в базе

~~~powershell
docker compose exec -T db psql -U coins -c "SELECT id, name, ticker, note FROM coins ORDER BY id"
~~~

![Результат запроса](screens/state.png)

Проверку добавления, изменения и удаления можно повторить командой `node api-check.js`
