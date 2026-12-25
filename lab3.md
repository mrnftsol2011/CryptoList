# Лаба 3. CI/CD

[Первый вариант](.github/workflows/naive.yml) · [Основной вариант](.github/workflows/release.yml) · [Запуски GitHub Actions](https://github.com/mrnftsol2011/CryptoList/actions)

В первом варианте образ собирается до тестов, кеш отключён, а у команды тестирования стоит `|| true`. Из-за этого даже при ошибке теста GitHub покажет успешный запуск. Все сборки получают один тег `latest`.

В основном варианте сначала проверяется синтаксис и запускаются тесты. Затем собирается образ из второй работы. Для зависимостей используется кеш npm, для слоёв образа — кеш Buildx. Перед публикацией Trivy проверяет образ. Если есть хотя бы одна находка уровня CRITICAL, шаг завершается с ошибкой.

В GHCR отправляется проверенный образ с тегом по SHA коммита. Для входа используется `GITHUB_TOKEN`. Пароли базы и страницы `/admin` создаёт [prepare.sh](prepare.sh) при запуске.

## Проверка на трёх ветках

Все три запуска начались после `git push`. Публикация и деплой разрешены только для `main`.

В [test-failure](https://github.com/mrnftsol2011/CryptoList/actions/runs/51827321886/job/160227851393) специально написал в тесте, что BTC неправильный тикер. Тест упал, до сборки дело не дошло.

![Ошибка в тесте на BTC](screens/failed-test.jpg)

В [scan-baseline](https://github.com/mrnftsol2011/CryptoList/actions/runs/51852614378/job/160308757262) тесты прошли. Тут я взял `Dockerfile.bad` из второй лабы. Trivy нашёл 638 HIGH и 22 CRITICAL. На этом всё и остановилось.

![Результат Trivy](screens/failed-scan.jpg)

В [main](https://github.com/mrnftsol2011/CryptoList/actions/runs/51827321728/job/160227851464) прошли все четыре теста, в том числе на тикер `1INCH`. В образе на Alpine после обновления BusyBox осталось 0 HIGH и 0 CRITICAL. Образ ушёл в GHCR и запустился на временной машине GitHub Actions.

![Запуск основной ветки](screens/push-main.jpg)

## Деплой

На этапе `Deploy` скачивается образ из GHCR. Compose запускает его с флагом `--no-build`. Так на стенд попадает именно та сборка, которую проверил Trivy.

Для коммита `08d6e74` проверил, что отвечает апи.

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
