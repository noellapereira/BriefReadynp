import { jsPDF } from 'jspdf';
import { buildTaskPlan } from './taskPlanner.js';

const labels = [
  ['objective', 'Project objective'], ['deliverables', 'Deliverables'],
  ['features', 'Features'], ['constraints', 'Constraints'],
  ['deadline', 'Deadline'], ['budget', 'Budget'],
  ['responsibilities', 'Responsibilities'], ['audience', 'Audience'],
];

function pdfText(value) {
  return String(value || 'Not specified')
    .replace(/₹/g, 'INR ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-');
}

function formatDuration(minutes) {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const remainingMinutes = minutes % 60;
  return [days && `${days}d`, hours && `${hours}h`, remainingMinutes && `${remainingMinutes}m`].filter(Boolean).join(' ') || '1m';
}

function formatDate(date) {
  return date.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function createProjectPlanPdf(project, referenceDate = new Date()) {
  const plan = buildTaskPlan(project, referenceDate);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 16;
  const lineHeight = 5;
  let y = 18;

  function ensureSpace(height) {
    if (y + height > pageHeight - margin) {
      pdf.addPage();
      y = margin;
    }
  }

  function writeLines(text, x, maxWidth, fontSize = 9, color = [47, 65, 57]) {
    pdf.setFontSize(fontSize);
    pdf.setTextColor(...color);
    const lines = pdf.splitTextToSize(pdfText(text), maxWidth);
    ensureSpace(lines.length * lineHeight + 1);
    pdf.text(lines, x, y);
    y += lines.length * lineHeight + 1;
  }

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(18);
  pdf.setTextColor(32, 62, 55);
  writeLines('Project brief and task planner', margin, pageWidth - margin * 2, 18, [32, 62, 55]);
  pdf.setFont('helvetica', 'normal');
  writeLines(project.name, margin, pageWidth - margin * 2, 12, [83, 106, 94]);
  y += 3;

  pdf.setFont('helvetica', 'bold');
  writeLines('Confirmed project brief', margin, pageWidth - margin * 2, 11, [32, 62, 55]);
  for (const [key, label] of labels) {
    const value = plan.values[key];
    pdf.setFont('helvetica', 'bold');
    writeLines(label, margin, pageWidth - margin * 2, 9, [68, 87, 76]);
    pdf.setFont('helvetica', 'normal');
    writeLines(value, margin + 2, pageWidth - margin * 2 - 2, 9);
  }

  y += 4;
  pdf.setFont('helvetica', 'bold');
  writeLines('Step-by-step task plan', margin, pageWidth - margin * 2, 11, [32, 62, 55]);
  pdf.setFont('helvetica', 'normal');
  writeLines(`Plan window: ${formatDate(plan.scheduleStart)} to ${formatDate(plan.deadlineAt)} | Total allocated: ${formatDuration(plan.totalMinutes)}`, margin, pageWidth - margin * 2, 8, [83, 106, 94]);

  plan.tasks.forEach((task, index) => {
    const taskLines = pdf.splitTextToSize(pdfText(`${index + 1}. ${task.task}`), pageWidth - margin * 2);
    ensureSpace(taskLines.length * lineHeight + 13);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(47, 65, 57);
    pdf.text(taskLines, margin, y);
    y += taskLines.length * lineHeight;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(100, 115, 105);
    pdf.text(`Owner: ${pdfText(task.owner)} | Time: ${formatDuration(task.minutes)} | ${formatDate(task.startAt)} - ${formatDate(task.endAt)}`, margin + 4, y);
    y += 7;
  });

  return { pdf, plan };
}

export function downloadProjectPlan(project) {
  const { pdf } = createProjectPlanPdf(project);
  const filename = (project.name || 'project-task-plan').replace(/[<>:"/\\|?*\x00-\x1f]/g, '-').trim() || 'project-task-plan';
  pdf.save(`${filename}-task-plan.pdf`);
}