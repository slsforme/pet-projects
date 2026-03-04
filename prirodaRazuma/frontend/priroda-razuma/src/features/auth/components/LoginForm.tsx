import axios from "axios";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap/dist/js/bootstrap.bundle.min.js";
import React, { FormEvent, useEffect, useState } from "react";
import { Button, Form, InputGroup, Spinner } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import MainLogo from "../../../assets/svg/main.svg";
import { getRoleById, getUserById } from "../../services/api";
import { authService } from "../services/api";
import "../styles/index.css";
import { LoginFormData } from "../types/auth.types";

// Компонент для красивого отображения ошибок
const ErrorAlert: React.FC<{ 
  message: string; 
  onDismiss: () => void;
  variant?: 'danger' | 'warning' | 'info';
}> = ({ message, onDismiss, variant = 'danger' }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    // Анимация появления только при первом рендере с новым сообщением
    if (message && !isClosing) {
      const timer = setTimeout(() => setIsVisible(true), 10);
      return () => clearTimeout(timer);
    }
  }, [message, isClosing]);

  const handleDismiss = () => {
    setIsClosing(true);
    setIsVisible(false);
    setTimeout(() => {
      onDismiss();
      setIsClosing(false);
    }, 300); // Задержка для анимации исчезновения
  };

  const getIcon = () => {
    switch (variant) {
      case 'danger':
        return '⚠️';
      case 'warning':
        return '⚡';
      case 'info':
        return 'ℹ️';
      default:
        return '⚠️';
    }
  };

  const getGradient = () => {
    switch (variant) {
      case 'danger':
        return 'linear-gradient(135deg, #ff6b6b 0%, #ee5a5a 100%)';
      case 'warning':
        return 'linear-gradient(135deg, #ffd93d 0%, #ffb700 100%)';
      case 'info':
        return 'linear-gradient(135deg, #74b9ff 0%, #0984e3 100%)';
      default:
        return 'linear-gradient(135deg, #ff6b6b 0%, #ee5a5a 100%)';
    }
  };

  return (
    <div
      style={{
        transform: isVisible ? 'translateY(0) scale(1)' : 'translateY(-10px) scale(0.95)',
        opacity: isVisible ? 1 : 0,
        transition: 'all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)',
        marginTop: '1rem',
        marginBottom: '1rem',
      }}
    >
      <div
        style={{
          background: getGradient(),
          borderRadius: '12px',
          padding: '16px 20px',
          color: 'white',
          position: 'relative',
          boxShadow: '0 8px 25px rgba(0,0,0,0.15)',
          border: 'none',
          overflow: 'hidden',
        }}
      >
        {/* Декоративный элемент */}
        <div
          style={{
            position: 'absolute',
            top: '-50%',
            right: '-50%',
            width: '100px',
            height: '100px',
            background: 'rgba(255,255,255,0.1)',
            borderRadius: '50%',
            pointerEvents: 'none',
          }}
        />
        
        <div className="d-flex align-items-start justify-content-between">
          <div className="d-flex align-items-start">
            <span 
              style={{ 
                fontSize: '1.2rem', 
                marginRight: '12px',
                lineHeight: '1.5',
              }}
            >
              {getIcon()}
            </span>
            <div>
              <div 
                style={{ 
                  fontWeight: '600',
                  fontSize: '0.95rem',
                  lineHeight: '1.4',
                  marginBottom: '4px',
                }}
              >
                Ошибка авторизации
              </div>
              <div 
                style={{ 
                  fontSize: '0.9rem',
                  opacity: '0.95',
                  lineHeight: '1.4',
                }}
              >
                {message}
              </div>
            </div>
          </div>
          
          <button
            onClick={handleDismiss}
            style={{
              background: 'rgba(255,255,255,0.2)',
              border: 'none',
              borderRadius: '50%',
              width: '28px',
              height: '28px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'background-color 0.2s ease',
              marginLeft: '12px',
              flexShrink: 0,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255,255,255,0.3)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(255,255,255,0.2)';
            }}
          >
            <span style={{ color: 'white', fontSize: '16px', lineHeight: '1' }}>×</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// Компонент для отображения ошибок полей
const FieldError: React.FC<{ message: string }> = ({ message }) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setIsVisible(true), 10);
      return () => clearTimeout(timer);
    } else {
      setIsVisible(false);
    }
  }, [message]);

  if (!message) return null;

  return (
    <div
      style={{
        transform: isVisible ? 'translateY(0)' : 'translateY(-5px)',
        opacity: isVisible ? 1 : 0,
        transition: 'all 0.2s ease-out',
        marginTop: '8px',
      }}
    >
      <div
        style={{
          background: 'linear-gradient(135deg, #ff6b6b 0%, #ee5a5a 100%)',
          color: 'white',
          padding: '8px 12px',
          borderRadius: '8px',
          fontSize: '0.85rem',
          fontWeight: '500',
          display: 'flex',
          alignItems: 'center',
          boxShadow: '0 4px 12px rgba(255, 107, 107, 0.3)',
        }}
      >
        <span style={{ marginRight: '6px', fontSize: '0.9rem' }}>⚠️</span>
        {message}
      </div>
    </div>
  );
};

const LoginForm: React.FC = () => {
  const [loginData, setLoginData] = useState<LoginFormData>({
    login: "",
    password: "",
  });
  const [errors, setErrors] = useState({
    login: "",
    password: "",
  });
  const [error, setError] = useState<string>("");
  const [errorKey, setErrorKey] = useState<number>(0); 
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  const navigate = useNavigate();
  
  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const validateField = (name: string, value: string) => {
    const loginRegex = /^[a-zA-Z0-9]+$/;
    const passwordRegex = /^[a-zA-Z0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]+$/;
    let error = "";

    switch (name) {
      case "login":
        if (!value) error = "Обязательное поле";
        else if (value.length < 5 || value.length > 50)
          error = "Длина должна быть от 5 до 50 символов";
        else if (!loginRegex.test(value))
          error = "Допустимы только латинские буквы и цифры";
        break;

      case "password":
        if (!value) error = "Обязательное поле";
        else if (value.length < 8 || value.length > 50)
          error = "Длина должна быть от 8 до 50 символов";
        else if (!passwordRegex.test(value)) error = "Недопустимые символы";
        break;
    }

    return error;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const { name, value } = e.target;
    let processedValue = value;

    if (name === "login") {
      processedValue = value.replace(/[^a-zA-Z0-9]/g, "");
    }

    const error = validateField(name, processedValue);

    setLoginData((prevData) => ({
      ...prevData,
      [name]: processedValue,
    }));

    setErrors((prev) => ({
      ...prev,
      [name]: error,
    }));
  };

  const validateForm = () => {
    const newErrors = {
      login: validateField("login", loginData.login),
      password: validateField("password", loginData.password),
    };

    setErrors(newErrors);
    return !Object.values(newErrors).some((error) => error !== "");
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setError("");
    setErrorKey(0); // Сброс ключа при новой попытке входа
  
    if (!validateForm()) return;
    setIsLoading(true);
  
    try {
      const { data } = await authService.login({
        username: loginData.login,
        password: loginData.password,
      });
  
      localStorage.setItem("access_token", data.access_token);
      localStorage.setItem("refresh_token", data.refresh_token);
      localStorage.setItem("user_id", data.user_id);
      localStorage.setItem("login", loginData.login);
  
      try {
        const userResponse = await getUserById(parseInt(data.user_id));
        const roleResponse = await getRoleById(userResponse.data.role_id);
  
        if (!userResponse.data.active) {
          throw new Error("ACCOUNT_DEACTIVATED");
        }
  
        localStorage.setItem("fio", userResponse.data.fio);
        localStorage.setItem("role", roleResponse.data.name);
        localStorage.setItem("role_id", roleResponse.data.id);
        localStorage.setItem("email", roleResponse.data.email);
  
        navigate("/cabinet");
      } catch (error) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        localStorage.removeItem("user_id");
        localStorage.removeItem("login");
  
        if (axios.isAxiosError(error)) {
          if (error.response?.data.detail === "Пользователь неактивен или удалён из системы") {
            setError("Ваша учётная запись деактивирована");
            setErrorKey(Date.now());
          } else {
            setError("Ошибка при загрузке данных пользователя");
            setErrorKey(Date.now());
          }
        } else if (error instanceof Error && error.message === "ACCOUNT_DEACTIVATED") {
          setError("Ваша учётная запись деактивирована");
          setErrorKey(Date.now());
        }
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 401) {
          if (err.response?.data.detail === "Пользователь неактивен или удалён из системы") {
            setError("Ваша учётная запись деактивирована");
            setErrorKey(Date.now());
          } else {
            setError("Вы неправильно ввели данные");
            setErrorKey(Date.now());
          }
        } else {
          setError(err.response?.data?.message || "Произошла ошибка при авторизации");
          setErrorKey(Date.now());
        }
      } else {
        setError("Неизвестная ошибка. Свяжитесь с Администратором");
        setErrorKey(Date.now());
      }
    } finally {
      setIsLoading(false);
    }
  };

  const isMobile = windowWidth < 768;

  return (
    <div className="container-fluid vh-100">
      <div className="row h-100">
        <div className={`${isMobile ? 'col-12' : 'col-md-6'} p-3 p-sm-4 p-md-5 d-flex flex-column ${isMobile ? 'justify-content-center' : 'justify-content-start'}`}>
          <div className={`${isMobile ? 'mb-4' : 'mb-3 mb-md-4 mt-3 mt-md-5'}`}>
            <div className="d-flex align-items-center mb-3 mb-md-5">
              <div
                className="rounded-circle border p-2 d-flex align-items-center justify-content-center"
                style={{ width: "80px", height: "80px" }}
              >
                <img
                  src={MainLogo}
                  alt="Brain icon"
                  style={{ width: "100%", height: "100%" }}
                />
              </div>
              <h1 className="ms-2 ms-md-3 fs-4 fs-md-3 fw-bold mb-0">«Природа Разума»</h1>
            </div>
          </div>

          <div
            className={`${isMobile ? 'w-100' : 'w-50'} mx-auto ${isMobile ? '' : 'mt-4 mt-md-5'}`}
            style={{ transform: isMobile ? "none" : "translateY(-10%)" }}
          >
            <h2 className="fs-3 fs-md-2 fw-bold mb-2">Авторизация</h2>
            <h3 className="fs-5 fs-md-4 fw-medium mb-3 mb-md-5">Войдите в личный кабинет</h3>

            <Form onSubmit={handleSubmit}>
              <Form.Group className="mb-3 mb-md-4" controlId="login">
                <Form.Label className="fs-6 fs-md-5 mb-2 mb-md-3">Введите логин</Form.Label>
                <Form.Control
                  type="text"
                  name="login"
                  placeholder="Логин"
                  size={isMobile ? "sm" : "lg"}
                  style={{ 
                    fontSize: isMobile ? "1rem" : "1.1rem", 
                    padding: isMobile ? "0.75rem" : "1rem",
                    borderColor: errors.login ? '#ff6b6b' : undefined,
                    transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                  }}
                  value={loginData.login}
                  onChange={handleChange}
                  disabled={isLoading}
                  isInvalid={false} // Отключаем стандартную валидацию Bootstrap
                  onFocus={(e) => {
                    if (!errors.login) {
                      e.target.style.borderColor = '#d3e29f';
                      e.target.style.boxShadow = '0 0 0 0.2rem rgba(211, 226, 159, 0.25)';
                    }
                  }}
                  onBlur={(e) => {
                    if (!errors.login) {
                      e.target.style.borderColor = '';
                      e.target.style.boxShadow = '';
                    }
                  }}
                />
                <FieldError message={errors.login} />
              </Form.Group>

              <Form.Group className="mb-4 mb-md-5" controlId="password">
                <Form.Label className="fs-6 fs-md-5 mb-2 mb-md-3">Введите пароль</Form.Label>
                <InputGroup hasValidation>
                  <Form.Control
                    type={showPassword ? "text" : "password"}
                    name="password"
                    placeholder="Пароль"
                    size={isMobile ? "sm" : "lg"}
                    style={{ 
                      fontSize: isMobile ? "1rem" : "1.1rem", 
                      padding: isMobile ? "0.75rem" : "1rem",
                      borderColor: errors.password ? '#ff6b6b' : undefined,
                      transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                    }}
                    value={loginData.password}
                    onChange={handleChange}
                    disabled={isLoading}
                    isInvalid={false} // Отключаем стандартную валидацию Bootstrap
                    onFocus={(e) => {
                      if (!errors.password) {
                        e.target.style.borderColor = '#d3e29f';
                        e.target.style.boxShadow = '0 0 0 0.2rem rgba(211, 226, 159, 0.25)';
                      }
                    }}
                    onBlur={(e) => {
                      if (!errors.password) {
                        e.target.style.borderColor = '';
                        e.target.style.boxShadow = '';
                      }
                    }}
                  />
                  <Button
                    variant="outline-secondary"
                    onClick={() => setShowPassword(!showPassword)}
                    disabled={isLoading}
                    style={{
                      borderLeft: "none",
                      borderColor: errors.password ? '#ff6b6b' : undefined,
                      display: "flex",
                      alignItems: "center",
                      padding: isMobile ? "0 0.75rem" : "0 1rem",
                    }}
                  >
                    {showPassword ? (
                      <i className="bi bi-eye-slash"></i>
                    ) : (
                      <i className="bi bi-eye"></i>
                    )}
                  </Button>
                </InputGroup>
                <FieldError message={errors.password} />
              </Form.Group>

              {error && (
                <ErrorAlert 
                  key={errorKey} // Принудительное пересоздание компонента при новой ошибке
                  message={error} 
                  onDismiss={() => {
                    setError("");
                    setErrorKey(0);
                  }}
                  variant="danger"
                />
              )}

              <Button
                type="submit"
                className="w-100 py-2 py-md-3 mt-3 mt-md-4 fw-bold"
                style={{
                  backgroundColor: "#d9e7a8",
                  color: "white",
                  fontSize: isMobile ? "1rem" : "1.2rem",
                  border: "none",
                  transition: 'all 0.2s ease',
                  boxShadow: '0 4px 12px rgba(217, 231, 168, 0.4)',
                }}
                disabled={isLoading}
                onMouseEnter={(e) => {
                  if (!isLoading) {
                    e.currentTarget.style.backgroundColor = '#c8d688';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                    e.currentTarget.style.boxShadow = '0 6px 16px rgba(217, 231, 168, 0.5)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isLoading) {
                    e.currentTarget.style.backgroundColor = '#d9e7a8';
                    e.currentTarget.style.transform = 'translateY(0)';
                    e.currentTarget.style.boxShadow = '0 4px 12px rgba(217, 231, 168, 0.4)';
                  }
                }}
              >
                {isLoading ? (
                  <>
                    <Spinner
                      as="span"
                      animation="border"
                      size="sm"
                      role="status"
                      aria-hidden="true"
                      variant="light"
                      className="me-2"
                    />
                    Вход...
                  </>
                ) : (
                  "Войти"
                )}
              </Button>
            </Form>
          </div>
        </div>

        {!isMobile && (
          <div
            className="col-md-6 d-none d-md-block"
            style={{
              background: "linear-gradient(135deg, #d3e29f 0%, #a3f49a 100%)",
              minHeight: "100vh",
            }}
          ></div>
        )}
      </div>
    </div>
  );
};

export default LoginForm;