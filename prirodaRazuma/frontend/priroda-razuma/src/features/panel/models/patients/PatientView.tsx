import { useEffect, useState } from "react";
import { Alert, Badge, Button, Card, Collapse, ListGroup, Modal } from "react-bootstrap";
import { useNavigate, useParams } from "react-router-dom";
import api from "../../../services/api";
import { Document, SubDirectories } from "../documents/types/documents.types";
import { Patient } from "./types/patients.types";


const PatientView = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [showDocumentsModal, setShowDocumentsModal] = useState(false);
  const [isLoadingDocuments, setIsLoadingDocuments] = useState(false);
  const [downloadingDocId, setDownloadingDocId] = useState<number | null>(null);
  const [expandedCategories, setExpandedCategories] = useState<{[key: string]: boolean}>({});

  const calculateAge = (dateOfBirth: string | Date | number | null): string => {
    if (!dateOfBirth) return "";
    const birthDate = new Date(dateOfBirth);
    const today = new Date();
    
    if (birthDate > today) {
        return "0 дней";
    }
  
    let years = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        years--;
    }
  
    if (years >= 1) {
        if (years === 1) return "1 год";
        else if (years > 1 && years < 5) return `${years} года`;
        else return `${years} лет`;
    }
  
    let months = (today.getFullYear() - birthDate.getFullYear()) * 12 
        + today.getMonth() - birthDate.getMonth();
    if (today.getDate() < birthDate.getDate()) {
        months--;
    }
  
    if (months >= 1) {
        if (months === 1) return "1 месяц";
        else if (months > 1 && months < 5) return `${months} месяца`;
        else return `${months} месяцев`;
    }
  
    const diffTime = Math.abs(today.getTime() - birthDate.getTime());
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  
    if (diffDays >= 7) {
        const weeks = Math.floor(diffDays / 7);
        if (weeks === 1) return "1 неделя";
        else if (weeks > 1 && weeks < 5) return `${weeks} недели`;
        else return `${weeks} недель`;
    } else {
        if (diffDays === 0) return "0 дней";
        else if (diffDays === 1) return "1 день";
        else if (diffDays > 1 && diffDays < 5) return `${diffDays} дня`;
        else return `${diffDays} дней`;
    }
  };

  const formatDate = (dateString: string | null): string => {
    if (!dateString) return "Не указана";
    const date = new Date(dateString);
    return date.toLocaleDateString("ru-RU");
  };

  const getCategoryColor = (category: SubDirectories): string => {
    const colors = {
      [SubDirectories.DIAGNOSTICS]: "#e74c3c",
      [SubDirectories.ANAMNESIS]: "#3498db",
      [SubDirectories.WORK_PLAN]: "#f39c12",
      [SubDirectories.COMMENTS]: "#9b59b6",
      [SubDirectories.PHOTOS_AND_VIDEOS]: "#27ae60",
    };
    return colors[category] || "#6c757d";
  };

  const getCategoryIcon = (category: SubDirectories): string => {
    const icons = {
      [SubDirectories.DIAGNOSTICS]: "🩺",
      [SubDirectories.ANAMNESIS]: "📋",
      [SubDirectories.WORK_PLAN]: "📝",
      [SubDirectories.COMMENTS]: "💬",
      [SubDirectories.PHOTOS_AND_VIDEOS]: "📸",
    };
    return icons[category] || "📄";
  };

  const handleDownload = async (documentId: number, filename: string) => {
    try {
      setDownloadingDocId(documentId);
      const response = await api.get(`/documents/${documentId}/download`, {
        responseType: 'blob'
      });
      
      const contentDisposition = response.headers["content-disposition"];
      let finalFilename = filename;

      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename=(.*)/);
        if (filenameMatch && filenameMatch.length > 1) {
          finalFilename = filenameMatch[1];
          if (finalFilename.startsWith('"') && finalFilename.endsWith('"')) {
            finalFilename = finalFilename.slice(1, -1);
          }
          finalFilename = decodeURIComponent(finalFilename);
        }
      }

      const blob = new Blob([response.data]);
      const fileUrl = window.URL.createObjectURL(blob);
      
      const link = window.document.createElement('a');
      link.href = fileUrl;
      link.setAttribute('download', finalFilename);
      window.document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(fileUrl);
    } catch (error) {
      setError("Ошибка скачивания файла");
    } finally {
      setDownloadingDocId(null);
    }
  };

  const fetchDocuments = async () => {
    if (!id) return;
    
    setIsLoadingDocuments(true);
    try {
      const response = await api.get("/documents");
      const docs: Document[] = response.data;
      const patientDocuments = docs.filter(doc => doc.patient_id === Number(id));
      setDocuments(patientDocuments);
    } catch (error) {
      setError("Ошибка загрузки документов")
    } finally {
      setIsLoadingDocuments(false);
    }
  };

  const handleShowDocuments = async () => {
    setShowDocumentsModal(true);
    await fetchDocuments();
  };

  const toggleCategoryExpansion = (category: string) => {
    setExpandedCategories(prev => ({
      ...prev,
      [category]: !prev[category]
    }));
  };

  const groupDocumentsByCategory = () => {
    return Object.values(SubDirectories).map(category => ({
      category,
      documents: documents.filter(doc => doc.subdirectory_type === category)
    }));
  };

  const renderDocuments = (categoryDocs: Document[], category: string) => {
    const isExpanded = expandedCategories[category];
    const showDropdown = categoryDocs.length > 5;
    const documentsToShow = showDropdown && !isExpanded ? categoryDocs.slice(0, 5) : categoryDocs;

    return (
      <>
        <ListGroup variant="flush">
          {documentsToShow.map((doc) => (
            <ListGroup.Item
              key={doc.id}
              style={{
                border: "none",
                borderRadius: "8px",
                marginBottom: "0.5rem",
                backgroundColor: "rgba(0,0,0,0.02)",
                transition: "all 0.2s ease",
              }}
              className="hover-lift"
              onMouseEnter={(e: any) => {
                e.currentTarget.style.backgroundColor = "rgba(102, 126, 234, 0.1)";
                e.currentTarget.style.transform = "translateX(5px)";
              }}
              onMouseLeave={(e: any) => {
                e.currentTarget.style.backgroundColor = "rgba(0,0,0,0.02)";
                e.currentTarget.style.transform = "translateX(0)";
              }}
            >
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <div style={{ fontWeight: "500", color: "#2c3e50" }}>
                    📄 {doc.name}
                  </div>
                </div>
                <div className="d-flex gap-2">
                  <Button
                    variant="outline-success"
                    size="sm"
                    onClick={() => handleDownload(doc.id, doc.name)}
                    disabled={downloadingDocId === doc.id}
                    style={{
                      borderRadius: "6px",
                      padding: "0.25rem 0.75rem",
                      fontSize: "0.8rem",
                    }}
                  >
                    {downloadingDocId === doc.id ? (
                      <>
                        <div 
                          className="spinner-border spinner-border-sm me-1" 
                          role="status"
                          style={{ width: "12px", height: "12px" }}
                        >
                          <span className="visually-hidden">Загрузка...</span>
                        </div>
                        ...
                      </>
                    ) : (
                      <>Скачать</>
                    )}
                  </Button>
                </div>
              </div>
            </ListGroup.Item>
          ))}
        </ListGroup>
        
        {showDropdown && (
          <>
            <Collapse in={isExpanded}>
              <div>
                <ListGroup variant="flush">
                  {categoryDocs.slice(5).map((doc) => (
                    <ListGroup.Item
                      key={doc.id}
                      style={{
                        border: "none",
                        borderRadius: "8px",
                        marginBottom: "0.5rem",
                        backgroundColor: "rgba(0,0,0,0.02)",
                        transition: "all 0.2s ease",
                      }}
                      className="hover-lift"
                      onMouseEnter={(e: any) => {
                        e.currentTarget.style.backgroundColor = "rgba(102, 126, 234, 0.1)";
                        e.currentTarget.style.transform = "translateX(5px)";
                      }}
                      onMouseLeave={(e: any) => {
                        e.currentTarget.style.backgroundColor = "rgba(0,0,0,0.02)";
                        e.currentTarget.style.transform = "translateX(0)";
                      }}
                    >
                      <div className="d-flex justify-content-between align-items-center">
                        <div>
                          <div style={{ fontWeight: "500", color: "#2c3e50" }}>
                            📄 {doc.name}
                          </div>
                        </div>
                        <div className="d-flex gap-2">
                          <Button
                            variant="outline-success"
                            size="sm"
                            onClick={() => handleDownload(doc.id, doc.name)}
                            disabled={downloadingDocId === doc.id}
                            style={{
                              borderRadius: "6px",
                              padding: "0.25rem 0.75rem",
                              fontSize: "0.8rem",
                            }}
                          >
                            {downloadingDocId === doc.id ? (
                              <>
                                <div 
                                  className="spinner-border spinner-border-sm me-1" 
                                  role="status"
                                  style={{ width: "12px", height: "12px" }}
                                >
                                  <span className="visually-hidden">Загрузка...</span>
                                </div>
                                ...
                              </>
                            ) : (
                              <>Скачать</>
                            )}
                          </Button>
                        </div>
                      </div>
                    </ListGroup.Item>
                  ))}
                </ListGroup>
              </div>
            </Collapse>
            
            <div className="text-center mt-3">
              <Button
                variant="outline-primary"
                size="sm"
                onClick={() => toggleCategoryExpansion(category)}
                style={{
                  borderRadius: "20px",
                  padding: "0.5rem 1.5rem",
                  fontSize: "0.9rem",
                  fontWeight: "500",
                  transition: "all 0.2s ease",
                }}
                onMouseEnter={(e: React.MouseEvent<HTMLButtonElement>) => {
                  e.currentTarget.style.transform = "translateY(-1px)";
                  e.currentTarget.style.boxShadow = "0 4px 12px rgba(0,123,255,0.3)";
                }}
                onMouseLeave={(e: React.MouseEvent<HTMLButtonElement>) => {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "none";
                }}
              >
                {isExpanded ? (
                  <>
                    Скрыть документы ({categoryDocs.length - 5})
                  </>
                ) : (
                  <>
                    Просмотреть все документы (+{categoryDocs.length - 5})
                  </>
                )}
              </Button>
            </div>
          </>
        )}
      </>
    );
  };

  useEffect(() => {
    const fetchPatient = async () => {
      if (!id) return;

      try {
        setIsLoading(true);
        const response = await api.get<Patient>(`/patients/${id}`);
        setPatient(response.data);
      } catch (error) {
        setError("Ошибка загрузки данных пациента");
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchPatient();
  }, [id]);

  if (isLoading) {
    return (
      <div className="container mt-4 d-flex justify-content-center">
        <div className="text-center">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Загрузка...</span>
          </div>
          <p className="mt-2">Загрузка данных пациента...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mt-4">
        <Alert variant="danger">{error}</Alert>
        <Button
          variant="outline-secondary"
          onClick={() => navigate("/patients")}
          style={{ borderRadius: "8px", padding: "10px 25px" }}
        >
          Назад к списку
        </Button>
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="container mt-4">
        <Alert variant="warning">Пациент не найден</Alert>
        <Button
          variant="outline-secondary"
          onClick={() => navigate("/patients")}
          style={{ borderRadius: "8px", padding: "10px 25px" }}
        >
          Назад к списку
        </Button>
      </div>
    );
  }

  return (
    <>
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
          <h2
            style={{
              color: "#2c3e50",
              marginBottom: "2rem",
              fontWeight: "600",
              borderBottom: "3px solid #D3E29F",
              paddingBottom: "0.5rem",
            }}
          >
            Информация о пациенте
          </h2>

          <Card style={{ border: "none", backgroundColor: "#f8f9fa" }}>
            <Card.Body style={{ padding: "2rem" }}>
              <div className="row mb-4">
                <div className="col-md-6">
                  <div className="mb-3">
                    <label className="fw-bold text-muted mb-2">ФИО</label>
                    <div
                      style={{
                        fontSize: "1.1rem",
                        fontWeight: "500",
                        color: "#2c3e50",
                      }}
                    >
                      {patient.fio || "Не указано"}
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="mb-3">
                    <label className="fw-bold text-muted mb-2">Возраст</label>
                    <div
                      style={{
                        fontSize: "1.1rem",
                        fontWeight: "500",
                        color: "#2c3e50",
                      }}
                    >
                      {calculateAge(patient.date_of_birth)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="row mb-4">
                <div className="col-md-6">
                  <div className="mb-3">
                    <label className="fw-bold text-muted mb-2">Дата рождения</label>
                    <div
                      style={{
                        fontSize: "1.1rem",
                        fontWeight: "500",
                        color: "#2c3e50",
                      }}
                    >
                      {formatDate(patient.date_of_birth)}
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <div className="mb-3">
                    <label className="fw-bold text-muted mb-2">Тип учреждения</label>
                    <div
                      style={{
                        fontSize: "1.1rem",
                        fontWeight: "500",
                        color: "#2c3e50",
                      }}
                    >
                      {patient.institution_type || "Не указано"}
                    </div>
                  </div>
                </div>
              </div>

          
            </Card.Body>
          </Card>

          <div className="d-flex justify-content-between mt-4">
            <Button
              variant="outline-secondary"
              onClick={() => navigate("/patients")}
              style={{ borderRadius: "8px", padding: "10px 25px" }}
            >
              Назад к списку
            </Button>
            <div className="d-flex gap-3">
              <Button
                variant="primary"
                onClick={handleShowDocuments}
                style={{
                  borderRadius: "12px",
                  padding: "12px 24px",
                  background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                  border: "none",
                  fontWeight: "500",
                  boxShadow: "0 4px 15px rgba(102, 126, 234, 0.4)",
                  transition: "all 0.3s ease",
                }}
                onMouseEnter={(e: any) => {
                  e.currentTarget.style.transform = "translateY(-2px)";
                  e.currentTarget.style.boxShadow = "0 6px 20px rgba(102, 126, 234, 0.6)";
                }}
                onMouseLeave={(e: any) => {
                  e.currentTarget.style.transform = "translateY(0)";
                  e.currentTarget.style.boxShadow = "0 4px 15px rgba(102, 126, 234, 0.4)";
                }}
              >
                📂 Посмотреть все документы ребёнка
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Модальное окно с документами */}
      <Modal
        show={showDocumentsModal}
        onHide={() => setShowDocumentsModal(false)}
        size="lg"
        centered
        style={{
          backdropFilter: "blur(5px)",
        }}
      >
        <Modal.Header
          closeButton
          style={{
            background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
            color: "white",
            border: "none",
            borderRadius: "0",
          }}
        >
          <Modal.Title style={{ fontWeight: "600", fontSize: "1.3rem" }}>
            📚 Документы пациента: {patient?.fio}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body style={{ padding: "0", maxHeight: "70vh", overflowY: "auto" }}>
          {isLoadingDocuments ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Загрузка документов...</span>
              </div>
              <p className="mt-3 text-muted">Загрузка документов...</p>
            </div>
          ) : (
            <div style={{ padding: "1.5rem" }}>
              {groupDocumentsByCategory().map(({ category, documents: categoryDocs }) => (
                <div key={category} className="mb-4">
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      marginBottom: "1rem",
                      padding: "0.75rem",
                      backgroundColor: "#f8f9fa",
                      borderRadius: "10px",
                      borderLeft: `4px solid ${getCategoryColor(category)}`,
                    }}
                  >
                    <span style={{ fontSize: "1.5rem", marginRight: "0.5rem" }}>
                      {getCategoryIcon(category)}
                    </span>
                    <h5 style={{ 
                      margin: 0, 
                      color: getCategoryColor(category),
                      fontWeight: "600"
                    }}>
                      {category}
                    </h5>
                    <Badge
                      bg="light"
                      text="dark"
                      style={{ 
                        marginLeft: "auto",
                        fontSize: "0.8rem",
                        padding: "0.4rem 0.8rem"
                      }}
                    >
                      {categoryDocs.length} документов
                    </Badge>
                  </div>
                  
                  {categoryDocs.length > 0 ? (
                    renderDocuments(categoryDocs, category)
                  ) : (
                    <div
                      style={{
                        textAlign: "center",
                        padding: "2rem",
                        color: "#6c757d",
                        backgroundColor: "rgba(0,0,0,0.02)",
                        borderRadius: "8px",
                        fontStyle: "italic",
                      }}
                    >
                      📭 Документы в данной категории отсутствуют
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer style={{ backgroundColor: "#f8f9fa", border: "none" }}>
          <Button
            variant="secondary"
            onClick={() => setShowDocumentsModal(false)}
            style={{ borderRadius: "8px", padding: "0.5rem 1.5rem" }}
          >
            Закрыть
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
};

export default PatientView;