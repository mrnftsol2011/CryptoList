# Лаба 2★. Восстановление и нагрузка

[Лаба 2](lab2.md)

В [compose.yaml](compose.yaml) поставил `restart: unless-stopped`. При старте обе копии апи ждут, пока база пройдёт проверку (`depends_on` с условием `service_healthy`).

Если сделать `docker compose stop`, контейнер так и останется выключенным. Поэтому я остановил сам Postgres внутри контейнера.

~~~powershell
docker inspect -f '{{.RestartCount}}' cryptolist-db-1
docker compose exec -T -u postgres db pg_ctl -D /var/lib/postgresql/data -m fast stop
docker inspect -f '{{.RestartCount}}' cryptolist-db-1
curl.exe -4 --cacert keys/cert.pem -i https://localhost/api
~~~

ID контейнера остался тем же, а `RestartCount` вырос с 0 до 1. Через 401 мс после команды остановки уже получил `200` и все три монеты. Это время до первого ответа, точный простой я не поймал.

![Перезапуск базы и ответ апи](screens/restart.png)

Для проверки лимитов запустил [load.ps1](load.ps1). Восемь клиентов шесть секунд читали список с отдельной копии апи напрямую, чтобы не срабатывал лимит nginx.

| CPU | Память | Ответов 200 | Ошибок |
|---|---:|---:|---:|
| 0,05 | 24 МиБ | 170 | 8 |
| 0,05 | 192 МиБ | 441 | 0 |
| 0,5 | 192 МиБ | 10 554 | 0 |

На 24 МиБ апи вышел из чата. Код выхода 137, в Docker `OOMKilled=true`. После увеличения памяти ошибки исчезли, но при 0,05 CPU счётчик `nr_throttled` дошёл до 65. При 0,5 CPU он составил 10. Для каждой копии API оставил 0,5 CPU и 192 МиБ.

![docker stats и cpu.stat](screens/load.png)
