# Лаба 3. CI/CD

[Первый вариант](.github/workflows/naive.yml) · [Основной вариант](.github/workflows/release.yml) · [Запуски GitHub Actions](https://github.com/mrnftsol2011/CryptoList/actions)

В первом варианте образ собирается до тестов, кеш отключён, а у команды тестирования стоит `|| true`. Из-за этого даже при ошибке теста GitHub покажет успешный запуск. Все сборки получают один тег `latest`.

Во втором варианте сначала идут проверка синтаксиса и тесты. Для зависимостей включил кеш npm, для слоёв образа — кеш Buildx. Если Trivy находит хотя бы одну CRITICAL, сборка останавливается.

Для входа в GHCR использую `GITHUB_TOKEN`, тег образа — SHA коммита. Пароли для базы и `/admin` создаёт [prepare.sh](prepare.sh).

## Проверка на трёх ветках

Пушил в три ветки. Публикация и деплой включены только в `main`.

В [test-failure](https://github.com/mrnftsol2011/CryptoList/actions/runs/51827321886/job/160227851393) специально написал в тесте, что BTC неправильный тикер. Тест упал, до сборки дело не дошло.

![Ошибка в тесте на BTC](screens/failed-test.jpg)

В [scan-baseline](https://github.com/mrnftsol2011/CryptoList/actions/runs/51852614378/job/160308757262) тесты прошли. Тут я взял `Dockerfile.bad` из второй лабы. Trivy нашёл 638 HIGH и 22 CRITICAL. Шаг Publish пропустился.

![Результат Trivy](screens/failed-scan.jpg)

В [main](https://github.com/mrnftsol2011/CryptoList/actions/runs/51827321728/job/160227851464) прошли все четыре теста, в том числе на тикер `1INCH`. В образе на Alpine после обновления BusyBox осталось 0 HIGH и 0 CRITICAL. Образ ушёл в GHCR и запустился на временной машине GitHub Actions.

![Запуск основной ветки](screens/push-main.jpg)

## Деплой

На машине GitHub Actions скачал образ `08d6e74…` из GHCR. Compose запустил его с `--no-build`. Сразу после запуска проверил апи.

~~~bash
curl -4fsSi --cacert keys/cert.pem https://localhost/api
~~~

~~~text
HTTP/1.1 200 OK
X-Instance: A

[]
~~~

База на новом стенде пустая. После этого [api-check.js](api-check.js) добавляет запись, меняет её, проверяет результат и удаляет тестовые данные. Последним запускается [тест nginx](check.js).

[Лаба 3★](lab3-star.md)
