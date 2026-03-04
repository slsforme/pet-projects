#!/bin/bash

# Функция для генерации безопасного пароля (без проблемных символов)
generate_password() {
    local length=${1:-12}
    
    if [ $length -lt 4 ]; then
        echo "Ошибка: Длина пароля должна быть не менее 4 символов" >&2
        return 1
    fi
    
    local lowercase="abcdefghijklmnopqrstuvwxyz"
    local uppercase="ABCDEFGHIJKLMNOPQRSTUVWXYZ"
    local digits="0123456789"
    # Безопасные символы (исключены: % $ & ' " \ `)
    local symbols="_-+@!^"
    local all_chars="${lowercase}${uppercase}${digits}${symbols}"
    
    # Генерируем пароль гарантированно нужной длины
    local password=""
    # Добавляем обязательные символы
    password+="${lowercase:$((RANDOM % ${#lowercase})):1}"
    password+="${uppercase:$((RANDOM % ${#uppercase})):1}"
    password+="${digits:$((RANDOM % ${#digits})):1}"
    password+="${symbols:$((RANDOM % ${#symbols})):1}"
    
    # Добавляем остальные символы
    for ((i=4; i<length; i++)); do
        password+="${all_chars:$((RANDOM % ${#all_chars})):1}"
    done
    
    # Перемешиваем пароль с помощью awk (более надежно)
    echo "$password" | awk '
    {
        s = $0
        len = length(s)
        for (i = len; i > 1; i--) {
            j = int(rand() * i) + 1
            tmp = substr(s, j, 1)
            s = substr(s, 1, j-1) substr(s, i, 1) substr(s, j+1)
            s = substr(s, 1, i-1) tmp substr(s, i)
        }
        print s
    }'
}

# Функция для обновления .env файла
update_env_file() {
    local filename="${1:-.env}"
    
    # Объявляем переменные
    declare -A variables
    
    # Заполняем переменные
    variables["DATA_DIR"]="./data"
    variables["BACKEND_DIR"]="backend"
    variables["REDIS_HOST"]="redis"
    variables["REDIS_PORT"]="6379"
    variables["REDIS_PASSWORD"]="null"
    variables["POSTGRES_PASSWORD"]="null"
    variables["POSTGRES_USER"]="postgres"
    variables["DB_NAME"]="prirodarazuma_db"
    variables["DB_HOST"]="postgres"
    variables["DB_PORT"]="5432"
    
    # Создаем/перезаписываем .env файл
    > "$filename"
    
    # Записываем переменные в файл
    for key in "${!variables[@]}"; do
        local value="${variables[$key]}"
        
        if [ "$value" = "null" ]; then
            value=$(generate_password 32)
            # Для отладки
            echo "Генерация $key: $value" >&2
        fi
        
        echo "${key}=${value}" >> "$filename"
    done
    
    echo "Файл $filename успешно создан/обновлен" >&2
}

# Основная функция
main() {
    # Инициализация RANDOM
    RANDOM=$(date +%s)
    
    update_env_file
    echo "Готово! Теперь можно запускать docker-compose"
}

# Запуск скрипта
main "$@"