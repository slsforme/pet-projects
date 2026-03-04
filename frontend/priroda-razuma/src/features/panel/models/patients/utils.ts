export const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const options: Intl.DateTimeFormatOptions = {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    };
    return new Intl.DateTimeFormat('ru-RU', options).format(date);
};

export const formatAge = (dateOfBirth: string | Date | number): string => {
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