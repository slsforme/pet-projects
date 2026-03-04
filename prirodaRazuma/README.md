# Программный комплекс "Природа разума"

Данный комплекс представляет из себя веб - приложение, разделённое на frontend и backend.

(тут диаграмма общения приложений)

Гайд по запуску и налаживанию веб - приложения:

Базовые данные для входа за админа:
login: **admin123**
password: **admin123**

# Как развернуть веб - приложение на хостинге (Ubuntu)?
1. Для начала необходимо обновить пакеты: 
`sudo apt update && sudo apt upgrade -y` 
2. Далее надо установить git: 
`sudo apt install git -y`
3. Также рекомендуется сразу установить Docker и docker compose plugin:
  - Для этого докачиваем необходимы зависимости: 
    `sudo apt update && sudo apt upgrade -y && sudo apt install ca-certificates curl gnupg lsb-release -y`
  - Добавляем GPG - ключ:
    `sudo mkdir -p /etc/apt/keyrings && curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg`
  - Добавляем репозиторий Docker:
    `echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
    $(lsb_release -cs) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null`
  - Устанавливаем Docker:
    `sudo apt update && sudo apt install docker-ce docker-ce-cli containerd.io docker-buildx-plugin -y`
4. Далее копируем репозиторий с GitHub:
`git clone https://github.com/slsforme/prirodaRazumaSoftwareSystem.git`
5. Переходим в корень проекта:
`cd prirodaRazumaSoftwareSystem`
6.


## Как развернуть веб - приложение локально?

Перед развёртыванием сайта необходимо скачать Docker и все необходимые плагины, включая docker compose

Также рекуомендуется просмотреть данные ресурсы:
- https://docs.docker.com/compose/install/
- https://docs.docker.com/compose/install/linux/

1. Для начала необходимо клонировать репозиторий:
`git clone https://github.com/slsforme/prirodaRazumaSoftwareSystem.git`
2. Далее надо перейти в клонированный репозиторий:
`cd prirodaRazumaSoftwareSystem`
3. Далее надо подтянуть сабмодули:
`git submodule update --init --remote --recursive`
4. Также необходимо сменить URL на frontend, для этого надо перейти в следующие файлы:
  - `web/frontend/priroda-razuma/src/features/services/api.ts`
  - `web/frontend/priroda-razuma/src/features/services/api.ts`
В данных файлах надо поменять baseURL на задокументированный URL - **http://localhost/api/v1**
5. Перед развёртыванием из корня проекта надо перейти в корень проекта для сайта:
`cd web`
6. Перед сборкой проекта необходимо заполнить **.env** вручную по **.env.example**, либо же при помощи скрипта **setup.sh**, для этого:
  пропишите: `chmod +x ./setup_env.sh && ./setup_env.sh`
7. Теперь для развёртывания необходимо прописать 
`docker compose up -d --build`
При ошибках, связанных с паролем БД перегенерируйте данные для .env
8. Для проверки работы сайта надо перейти на URL **http://localhost**
9. Для проверки работы API необходимо открыть документацию по ссылке **http://localhost/api/v1/docs**


