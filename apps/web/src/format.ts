// RNF-02: datas em dd/MM/yyyy HH:mm no fuso de São Paulo.
const dateTime = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Sao_Paulo",
});

export const formatDateTime = (iso: string): string => dateTime.format(new Date(iso)).replace(", ", " ");
