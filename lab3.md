# Лаба 3. CI/CD

[Первый вариант](.github/workflows/naive.yml) · [Основной вариант](.github/workflows/release.yml) · [Запуски GitHub Actions](https://github.com/mrnftsol2011/CryptoList/actions)

В первом варианте образ собирается до тестов, кеш отключён, а у команды тестирования стоит `|| true`. Из-за этого даже при ошибке теста GitHub покажет успешный запуск. Все сборки получают один тег `latest`.

Во втором варианте сначала идут проверка синтаксиса и тесты. Для зависимостей включил кеш npm, для слоёв образа — кеш Buildx. Если Trivy находит хотя бы одну CRITICAL, сборка останавливается.

Для входа в GHCR использую `GITHUB_TOKEN`, тег образа — SHA коммита. Пароли для базы и `/admin` создаёт [prepare.sh](prepare.sh).

## Проверка на трёх ветках

Пушил в три ветки. Публикация и деплой включены только в `main`.

В [test-failure](https://github.com/mrnftsol2011/CryptoList/actions/runs/51827321886/job/160227851393) специально написал в тесте, что BTC неправильный тикер. Тест упал, до сборки дело не дошло.

![Ошибка в тесте на BTC](screens/failed-test.jpg)

В [scan-baseline](https://github.com/mrnftsol2011/CryptoList/actions/runs/51852614378/job/160308757262) тесты прошли. Тут я взял `Dockerfile.bad` из второй лабы.Trivy остановил сборку до публикации.

![Результат Trivy](screens/failed-scan.jpg)

В [main](https://github.com/mrnftsol2011/CryptoList/actions/runs/51856506414/job/160321307350) взял `node:24-alpine`, убрал npm из рабочего образа и обновил BusyBox. Все четыре теста прошли.

| Образ | HIGH | CRITICAL |
|---|---:|---:|
| node:24 | 638 | 22 |
| node:24-alpine после обновления | 0 | 0 |

![Вывод Trivy и проверка апи](screens/trivy.png)

[Все этапы запуска](screens/steps.png) · [Первый зелёный прогон](screens/push-main.jpg)

## Деплой

GitHub Actions отправляет образ в GHCR с тегом по SHA коммита, скачивает его и поднимает через Compose. После curl скрипт [api-check.js](api-check.js) добавляет, меняет и удаляет запись. Потом запускается [проверка nginx](check.js).

Обычный запуск из ZIP описан в [README](README.md). Для деплоя из Actions клонирую репозиторий по HTTPS через Git for Windows, открываю папку в PowerShell и один раз запускаю `.\start.ps1`. Нужна чистая ветка `main` и вход в свой GitHub через Git Credential Manager.

~~~powershell
.\deploy.ps1
~~~

Для этой команды достаточно доступа к репозиторию и артефактам Actions. [Скрипт](deploy.ps1) ищет сборку для текущего кода, скачивает проверенный образ и запускает его без пересборки. Если менялись только отчёты или скрины, подходит и предыдущая сборка с тем же кодом.

Образ хранится в артефактах неделю. Если срок вышел, в Actions нужно выбрать CryptoList и запустить Run workflow на `main`. Для этого нужны права на запуск. С правами на запись можно отправить свой коммит и дождаться деплоя одной командой — `.\deploy.ps1 -Push`.

На машине GitHub список был пустой. У меня после деплоя остались BTC, ETH и SOL.

![Локальный деплой и ответ curl](screens/deploy.png)

[Лаба 3★](lab3-star.md)
