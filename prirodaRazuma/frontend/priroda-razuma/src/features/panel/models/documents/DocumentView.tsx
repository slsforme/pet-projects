import { useEffect, useState } from "react";
import { Alert, Badge, Button, Card } from "react-bootstrap";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../../services/api";
import { SubDirectories } from "./types/documents.types";

interface DocumentData {
  id: number;
  name: string;
  filename: string;
  subdirectory_type: SubDirectories;
  patient_id: number;
  author_id: number;
  created_at: string;
  updated_at: string;
  file_size?: number;
  file_type?: string;
}

interface Patient {
  id: number;
  fio: string;
}

interface Author {
  id: number;
  name?: string;
  username?: string;
  fio?: string; 
}

const DocumentView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  
  const [document, setDocument] = useState<DocumentData | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [author, setAuthor] = useState<Author | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [downloadingDocId, setDownloadingDocId] = useState<number | null>(null); 

  useEffect(() => {
    const fetchDocumentData = async () => {
      if (!id) {
        setError("ID документа не найден");
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        
        const docRes = await api.get(`/documents/${id}`);
        const documentData = docRes.data;
        setDocument(documentData);

        if (documentData.patient_id) {
          try {
            const patientRes = await api.get(`/patients/${documentData.patient_id}`);
            setPatient(patientRes.data);
          } catch (patientError) {
            console.warn("Не удалось загрузить данные пациента:", patientError);
          }
        }

        if (documentData.author_id) {
          try {
            const authorRes = await api.get(`/users/${documentData.author_id}`);
            setAuthor(authorRes.data);
          } catch (authorError) {
            console.warn("Не удалось загрузить данные автора:", authorError);
          }
        }

      } catch (error: any) {
        if (error.response?.status === 404) {
          setError("Документ не найден");
        } else {
          setError("Ошибка загрузки данных документа");
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchDocumentData();
  }, [id]);

  const formatFileSize = (bytes?: number): string => {
    if (!bytes) return "Неизвестно";
    
    const sizes = ['Байт', 'КБ', 'МБ', 'ГБ'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const formatDate = (dateString: string): string => {
    try {
      return new Date(dateString).toLocaleString('ru-RU', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return "Неизвестно";
    }
  };

  const handleDownload = async () => {
    if (!document) return;
  
    try {
      setDownloadingDocId(document.id);
      const response = await api.get(`/documents/${id}/download`, {
        responseType: 'blob'
      });
      
      const contentDisposition = response.headers["content-disposition"];
      let filename = document.filename;
  
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename=(.*)/);
        if (filenameMatch && filenameMatch.length > 1) {
          filename = filenameMatch[1];
          if (filename.startsWith('"') && filename.endsWith('"')) {
            filename = filename.slice(1, -1);
          }
          filename = decodeURIComponent(filename);
        }
      }
  
      const blob = new Blob([response.data]);
      const fileUrl = window.URL.createObjectURL(blob);
      
      const link = window.document.createElement('a');
      link.href = fileUrl;
      link.setAttribute('download', filename);
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(fileUrl);
    } catch (error) {
      setError("Ошибка загрузки файла");
    } finally {
      setDownloadingDocId(null);
    }
  };


  if (isLoading) {
    return (
      <div 
        className="container mt-4 d-flex justify-content-center align-items-center"
        style={{ minHeight: "50vh" }}
      >
        <div className="text-center">
          <div className="spinner-border text-success" role="status">
            <span className="visually-hidden">Загрузка...</span>
          </div>
          <p className="mt-3 text-muted">Загрузка документа...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mt-4" style={{ maxWidth: "800px" }}>
        <Alert variant="danger" className="text-center">
          {error}
        </Alert>
        <div className="text-center">
          <Button 
            variant="outline-secondary" 
            onClick={() => navigate("/documents")}
            style={{ borderRadius: "8px", padding: "10px 25px" }}
          >
            Вернуться к списку документов
          </Button>
        </div>
      </div>
    );
  }

  if (!document) {
    return (
      <div className="container mt-4" style={{ maxWidth: "800px" }}>
        <Alert variant="warning" className="text-center">
          Документ не найден
        </Alert>
      </div>
    );
  }

  return (
    <div
      className="container mt-4"
      style={{
        maxWidth: "800px",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        minHeight: "100vh",
      }}
    >
      <div
        style={{
          backgroundColor: "white",
          borderRadius: "15px",
          boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
          padding: "2rem",
          width: "100%",
          margin: "20px",
        }}
      >
        <div className="d-flex justify-content-between align-items-center mb-4">
          <h2
            style={{
              color: "#2c3e50",
              fontWeight: "600",
              borderBottom: "3px solid #D3E29F",
              paddingBottom: "0.5rem",
              marginBottom: "0",
            }}
          >
            Просмотр документа
          </h2>
          <div className="d-flex gap-2">


          </div>
        </div>

        {error && <Alert variant="danger" className="mb-4">{error}</Alert>}

        <div className="row g-4">
          <div className="col-12">
            <Card className="border-0 shadow-sm">
              <Card.Header 
                className="bg-light border-0 d-flex align-items-center gap-2"
                style={{ borderRadius: "10px 10px 0 0" }}
              >
                <div
                  style={{
                    backgroundColor: "#F5F9E7",
                    borderRadius: "50%",
                    width: "35px",
                    height: "35px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M14 2H6C5.46957 2 4.96086 2.21071 4.58579 2.58579C4.21071 2.96086 4 3.46957 4 4V20C4 20.5304 4.21071 21.0391 4.58579 21.4142C4.96086 21.7893 5.46957 22 6 22H18C18.5304 22 19.0391 21.7893 19.4142 21.4142C19.7893 21.0391 20 20.5304 20 20V8L14 2Z"
                      stroke="#6B8E23"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M14 2V8H20"
                      stroke="#6B8E23"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <h5 className="mb-0 text-dark">Информация о файле</h5>
              </Card.Header>
              <Card.Body style={{ padding: "1.5rem" }}>
                <div className="row">
                  <div className="col-md-8">
                    <h4 className="text-primary mb-3">{document.name}</h4>
                    <div className="mb-3">
                    </div>
                    {document.file_size && (
                      <div className="mb-3">
                        <strong>Размер файла:</strong>
                        <span className="text-muted ms-2">{formatFileSize(document.file_size)}</span>
                      </div>
                    )}
                  </div>
                  <div className="col-md-4 text-md-end">
                    <Button
                      variant="success"
                      onClick={handleDownload}
                      disabled={downloadingDocId === document.id}
                      style={{
                        backgroundColor: "#D3E29F",
                        border: "none",
                        borderRadius: "8px",
                        padding: "12px 25px",
                        fontWeight: "500",
                        color: "#2c3e50",
                      }}
                      className="w-100"
                    >
                      {downloadingDocId === document.id ? (
                        <>
                          <div 
                            className="spinner-border spinner-border-sm me-2" 
                            role="status"
                            style={{ width: "16px", height: "16px" }}
                          >
                            <span className="visually-hidden">Загрузка...</span>
                          </div>
                          Скачивание...
                        </>
                      ) : (
                        <>
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            className="me-2"
                          >
                            <path
                              d="M21 15V19C21 19.5304 20.7893 20.0391 20.4142 20.4142C20.0391 20.7893 19.5304 21 19 21H5C4.46957 21 3.96086 20.7893 3.58579 20.4142C3.21071 20.0391 3 19.5304 3 19V15M7 10L12 15M12 15L17 10M12 15V3"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                          Скачать файл
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </Card.Body>
            </Card>
          </div>

          <div className="col-md-6">
            <Card className="border-0 shadow-sm h-100">
              <Card.Header 
                className="bg-light border-0"
                style={{ borderRadius: "10px 10px 0 0" }}
              >
                <h6 className="mb-0 text-dark">Категоризация</h6>
              </Card.Header>
              <Card.Body>
                <div className="mb-3">
                  <strong className="text-muted d-block mb-1">Тип директории:</strong>
                  <Badge 
                  bg="success"
                  style={{ 
                    fontSize: "0.9rem", 
                    padding: "8px 12px",
                    fontWeight: "normal",
                    border: "none" 
                  }}
                >
                  {document.subdirectory_type}
                </Badge>
                </div>
                <div>
                  <strong className="text-muted d-block mb-1">Пациент:</strong>
                  {patient ? (
                    <span className="text-dark">{patient.fio}</span>
                  ) : (
                    <span className="text-muted">Загрузка...</span>
                  )}
                </div>
              </Card.Body>
            </Card>
          </div>

          {/* Метаданные */}
          <div className="col-md-6">
            <Card className="border-0 shadow-sm h-100">
              <Card.Header 
                className="bg-light border-0"
                style={{ borderRadius: "10px 10px 0 0" }}
              >
                <h6 className="mb-0 text-dark">Метаданные</h6>
              </Card.Header>
              <Card.Body>
                <div className="mb-3">
                  <strong className="text-muted d-block mb-1">Автор:</strong>
                  {author ? (
                    <span className="text-dark">{author.username || author.fio || 'Неизвестно'}</span>
                  ) : (
                    <span className="text-muted">Загрузка...</span>
                  )}
                </div>
                <div className="mb-3">
                  <strong className="text-muted d-block mb-1">Создано:</strong>
                  <span className="text-dark">{formatDate(document.created_at)}</span>
                </div>
                <div>
                  <strong className="text-muted d-block mb-1">Изменено:</strong>
                  <span className="text-dark">{formatDate(document.updated_at)}</span>
                </div>
              </Card.Body>
            </Card>
          </div>
        </div>

        {/* Действия */}
        <div className="d-flex justify-content-end gap-3 mt-4 pt-3 border-top">
          <Button
            variant="outline-secondary"
            onClick={() => navigate("/documents")}
            style={{
              borderRadius: "8px",
              padding: "10px 25px",
              transition: "all 0.2s ease",
            }}
          >
            Вернуться к списку
          </Button>
        </div>

        <style>{`
          .card {
            transition: all 0.2s ease;
          }
          .card:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 25px rgba(0,0,0,0.12) !important;
          }
          .btn:hover {
            transform: translateY(-1px);
          }
        `}</style>
      </div>
    </div>
  );
};

export default DocumentView;