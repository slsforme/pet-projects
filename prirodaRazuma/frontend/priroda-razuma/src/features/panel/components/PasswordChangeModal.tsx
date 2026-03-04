import React, { useEffect, useState } from "react";
import { Button, Form, InputGroup, Modal, Toast, ToastContainer } from "react-bootstrap";
import api from "../../services/api";

interface PasswordChangeModalProps {
  show: boolean;
  onHide: () => void;
  userId: number;
}

export const changeUserPassword = (
  userId: number,
  passwordData: {
    current_password: string;
    new_password: string;
    confirm_password: string;
  },
) => {
  return api.post(`users/${userId}/change-password`, passwordData);
};

const PasswordChangeModal: React.FC<PasswordChangeModalProps> = ({
  show,
  onHide,
  userId
}) => {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const [showToast, setShowToast] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [toastVariant, setToastVariant] = useState<"success" | "danger">(
    "success",
  );

  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errors, setErrors] = useState({
    oldPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const passwordRegex = /^[a-zA-Z0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]+$/;
  const minLength = 8;
  const maxLength = 50;

  useEffect(() => {
    if (!show) {
      setErrors({
        oldPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
    }
  }, [show]);

  const validateField = (name: string, value: string) => {
    let error = "";

    switch (name) {
      case "oldPassword":
        if (!value) {
          error = "Обязательное поле";
        }
        break;

      case "newPassword":
        if (!value) {
          error = "Обязательное поле";
        } else if (value.length < minLength) {
          error = `Пароль должен содержать минимум ${minLength} символов`;
        } else if (value.length > maxLength) {
          error = `Пароль должен содержать максимум ${maxLength} символов`;
        } else if (!passwordRegex.test(value)) {
          error = "Пароль содержит недопустимые символы. Разрешены только буквы, цифры и специальные символы: !@#$%^&*()_+-=[]{};':\"\\|,.<>/?";
        }
        break;

      case "confirmPassword":
        if (!value) {
          error = "Обязательное поле";
        } else if (value !== newPassword) {
          error = "Пароли не совпадают";
        }
        break;
    }

    return error;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const { name, value } = e.target;
    
    let processedValue = value;
    
    // Для паролей применяем фильтрацию символов
    if (name === "newPassword" || name === "confirmPassword") {
      processedValue = value.replace(/[^a-zA-Z0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/g, "");
    }

    const error = validateField(name, processedValue);

    switch (name) {
      case "oldPassword":
        setOldPassword(processedValue);
        break;
      case "newPassword":
        setNewPassword(processedValue);
        break;
      case "confirmPassword":
        setConfirmPassword(processedValue);
        break;
    }

    setErrors((prev) => ({
      ...prev,
      [name]: error,
    }));
  };

  const validateForm = () => {
    const newErrors = {
      oldPassword: validateField("oldPassword", oldPassword),
      newPassword: validateField("newPassword", newPassword),
      confirmPassword: validateField("confirmPassword", confirmPassword),
    };

    setErrors(newErrors);
    return !Object.values(newErrors).some((error) => error !== "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) return;

    try {
      setLoading(true);
      setShowToast(false);

      await changeUserPassword(userId, {
        current_password: oldPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });

      setToastMessage("Пароль успешно изменен");
      setToastVariant("success");

      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setTimeout(onHide, 1500);
    } catch (err: any) {
      let errorMsg = "Произошла ошибка при смене пароля";
      
      if (err.response?.data?.detail) {
        errorMsg = err.response.data.detail;
      } else if (err.response?.data?.message) {
        errorMsg = err.response.data.message;
      }
      
      setToastMessage(errorMsg);
      setToastVariant("danger");
    } finally {
      setLoading(false);
      setShowToast(true);
    }
  };

  return (
    <>
      <ToastContainer
        position="top-center" 
        className="p-3"
        style={{ zIndex: 1070 }}
      >
        <Toast
          show={showToast}
          onClose={() => setShowToast(false)}
          delay={3000}
          autohide
          bg={toastVariant}
        >
          <Toast.Header closeButton>
            <strong className="me-auto">
              {toastVariant === "success" ? "Успех" : "Ошибка"}
            </strong>
          </Toast.Header>
          <Toast.Body className="text-white">{toastMessage}</Toast.Body>
        </Toast>
      </ToastContainer>

      <Modal
        show={show}
        onHide={onHide}
        centered
        backdrop="static"
        keyboard={false}
      >
        <Modal.Header closeButton>
          <Modal.Title>Изменение пароля</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Form onSubmit={handleSubmit}>
            <Form.Group className="mb-3" controlId="oldPassword">
              <Form.Label>Текущий пароль</Form.Label>
              <InputGroup hasValidation>
                <Form.Control
                  type={showOldPassword ? "text" : "password"}
                  name="oldPassword"
                  placeholder="Введите текущий пароль"
                  value={oldPassword}
                  onChange={handleChange}
                  isInvalid={!!errors.oldPassword}
                  disabled={loading}
                />
                <Button
                  variant="outline-secondary"
                  onClick={() => setShowOldPassword(!showOldPassword)}
                  disabled={loading}
                  style={{
                    borderLeft: "none",
                    display: "flex",
                    alignItems: "center",
                    padding: "0 1rem",
                    borderRadius: "0 10px 10px 0"
                  }}
                >
                  {showOldPassword ? (
                    <i className="bi bi-eye-slash"></i>
                  ) : (
                    <i className="bi bi-eye"></i>
                  )}
                </Button>
                <Form.Control.Feedback type="invalid">
                  {errors.oldPassword}
                </Form.Control.Feedback>
              </InputGroup>
            </Form.Group>

            <Form.Group className="mb-3" controlId="newPassword">
              <Form.Label>Новый пароль</Form.Label>
              <InputGroup hasValidation>
                <Form.Control
                  type={showNewPassword ? "text" : "password"}
                  name="newPassword"
                  placeholder="Введите новый пароль"
                  value={newPassword}
                  onChange={handleChange}
                  isInvalid={!!errors.newPassword}
                  disabled={loading}
                />
                <Button
                  variant="outline-secondary"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  disabled={loading}
                  style={{
                    borderLeft: "none",
                    display: "flex",
                    alignItems: "center",
                    padding: "0 1rem",
                    borderRadius: "0 10px 10px 0"
                  }}
                >
                  {showNewPassword ? (
                    <i className="bi bi-eye-slash"></i>
                  ) : (
                    <i className="bi bi-eye"></i>
                  )}
                </Button>
                <Form.Control.Feedback type="invalid">
                  {errors.newPassword}
                </Form.Control.Feedback>
              </InputGroup>
            </Form.Group>

            <Form.Group className="mb-3" controlId="confirmPassword">
              <Form.Label>Подтверждение пароля</Form.Label>
              <InputGroup hasValidation>
                <Form.Control
                  type={showConfirmPassword ? "text" : "password"}
                  name="confirmPassword"
                  placeholder="Повторите новый пароль"
                  value={confirmPassword}
                  onChange={handleChange}
                  isInvalid={!!errors.confirmPassword}
                  disabled={loading}
                />
                <Button
                  variant="outline-secondary"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  disabled={loading}
                  style={{
                    borderLeft: "none",
                    display: "flex",
                    alignItems: "center",
                    borderRadius: "0 10px 10px 0",
                    padding: "0 1rem", 
                  }}
                >
                  {showConfirmPassword ? (
                    <i className="bi bi-eye-slash"></i>
                  ) : (
                    <i className="bi bi-eye"></i>
                  )}
                </Button>
                <Form.Control.Feedback type="invalid">
                  {errors.confirmPassword}
                </Form.Control.Feedback>
              </InputGroup>
            </Form.Group>

            <div className="d-grid">
              <Button
                variant="primary"
                type="submit"
                disabled={loading}
                style={{
                  backgroundColor: "#D3E29F",
                  color: "white",
                  border: "none",
                }}
              >
                {loading ? "Отправка..." : "Изменить пароль"}
              </Button>
            </div>
          </Form>
        </Modal.Body>
      </Modal>
    </>
  );
};

export default PasswordChangeModal;