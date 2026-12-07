const sampleText = `RELATORIO DE CULTO

1- Mulheres Radiantes Main- Dcns Zoe

1. Deaconess Zoe 
2. Cacilda 
3. Lígia 
4. Maria Tala  + 5 first timers 
5. 

Total = 9 
First timers = 5 

2- Mulheres Radiantes Visionarias- Sis Eduarda Manganhela

3- Mulheres Radiantes Excellence- Sis Virginia Filipe
Presencial 
1. Virgínia Filipe 
2. Nelma Banze
ATT: 2
FT:

4- Mulheres Radiantes Excellence- Sis  Assuscena  


5- Mulheres Radiantes Em accao- Sis Nomissa Sousa


6- Mulheres Radiantes  Ousadas- Sis Sabina Rafael
Presencial 
1. Sabina Tembe 
2. Erca Babilone
3. Aninha Tinoco
4. Helena
5. Fátima
6. Cacilda
On-line
1. Francilia 
2. Silvia
ATT: 2
FT:
7- Mulheres Radiantes  Ousadas A - Sis Maida Gerere
Online
1. Maida
2. Cídia
3. Zaida
4. Lina
8- Mulheres Radiantes  Ousadas B	-sis Nordina

9- Mulheres Radiantes  Virtuous - sis Lara Soares

10- Mulheres Radiantes  Perfection- sis Beatriz Raiva

11- Mulheres RadiantesPower- sis Celesia Machel`;

function parseSmartWhatsAppCellReportText(rawText) {
  if (!rawText || typeof rawText !== "string") return [];
  const lines = rawText.split(/\r?\n/).map(l => l.trim());

  // Regex for cell headers:
  // e.g. "1- Mulheres Radiantes Main- Dcns Zoe"
  // or "7- Mulheres Radiantes  Ousadas A - Sis Maida Gerere"
  // or "1. Célula Shalom - João"
  // Notice the dash separating cell name and leader, or a dash after the number ("1-")
  const cellHeaderWithDashNumRegex = /^(\d{1,3})[\s]*[-–—:][\s]*(.+)$/;
  const cellHeaderWithPeriodRegex = /^(\d{1,3})\.[\s]+([A-Za-zÀ-ÖØ-öø-ÿ0-9\s]+?)\s*[-–—]\s*(.*)$/;

  const cellBlocks = [];
  let currentBlock = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;

    // Check if line is title
    if (/^relat[oó]rio/i.test(line)) {
      continue;
    }

    let isCellHeader = false;
    let cellIdx = 0;
    let rawCellName = "";
    let rawLeaderName = "";

    const matchDash = line.match(cellHeaderWithDashNumRegex);
    const matchPeriod = line.match(cellHeaderWithPeriodRegex);

    if (matchDash) {
      // Line starts with "1-", "2-", etc.
      isCellHeader = true;
      cellIdx = parseInt(matchDash[1], 10);
      const rest = matchDash[2].trim();
      const parts = rest.split(/\s*[-–—]\s*/);
      rawCellName = parts[0] || rest;
      rawLeaderName = parts.slice(1).join(" - ").trim();
    } else if (matchPeriod) {
      // Line starts with "1. Cell Name - Leader Name"
      isCellHeader = true;
      cellIdx = parseInt(matchPeriod[1], 10);
      rawCellName = matchPeriod[2].trim();
      rawLeaderName = matchPeriod[3].trim();
    } else if (/^c[eé]lula\s*[:\-]/i.test(line)) {
      isCellHeader = true;
      cellIdx = (currentBlock ? currentBlock.index + 1 : 1);
      const rest = line.replace(/^c[eé]lula\s*[:\-]\s*/i, "").trim();
      const parts = rest.split(/\s*[-–—]\s*/);
      rawCellName = parts[0] || rest;
      rawLeaderName = parts.slice(1).join(" - ").trim();
    }

    if (isCellHeader) {
      if (currentBlock) {
        cellBlocks.push(currentBlock);
      }
      currentBlock = {
        index: cellIdx,
        rawHeader: line,
        cellName: rawCellName,
        leaderName: rawLeaderName,
        lines: []
      };
    } else if (currentBlock) {
      currentBlock.lines.push(line);
    }
  }

  if (currentBlock) {
    cellBlocks.push(currentBlock);
  }

  // Now process each cell block
  return cellBlocks.map(block => {
    let attExplicit = null;
    let ftCount = 0;
    let ncCount = 0;
    let offering = 0;
    const attendees = [];
    let currentMode = "Presencial"; // or Online

    for (const rawLine of block.lines) {
      const line = rawLine.trim();
      if (!line) continue;

      if (/^presencial/i.test(line)) {
        currentMode = "Presencial";
        continue;
      }
      if (/^on-?line/i.test(line)) {
        currentMode = "Online";
        continue;
      }

      // Check totals: "Total = 9", "Total: 9", "ATT: 2", "ATT = 2", "Presenças: 2"
      const totalMatch = line.match(/^(?:total|att|presen[cç]as?)\s*[:=]\s*(\d+)/i);
      if (totalMatch) {
        attExplicit = parseInt(totalMatch[1], 10);
        continue;
      }

      // Check First Timers: "First timers = 5", "FT: 5", "FT:", "Novos: 2"
      const ftMatch = line.match(/^(?:first\s*timers?|ft|novos?)\s*[:=]?\s*(\d*)/i);
      if (ftMatch) {
        ftCount = ftMatch[1] ? parseInt(ftMatch[1], 10) : 0;
        continue;
      }

      // Check New Converts: "New converts = 1", "NC: 1"
      const ncMatch = line.match(/^(?:new\s*converts?|nc|convertidos?)\s*[:=]?\s*(\d*)/i);
      if (ncMatch) {
        ncCount = ncMatch[1] ? parseInt(ncMatch[1], 10) : 0;
        continue;
      }

      // Check Offering: "Oferta = 500", "Oferta: 500"
      const offerMatch = line.match(/^oferta\s*[:=]\s*(\d+(?:[\.,]\d+)?)/i);
      if (offerMatch) {
        offering = parseFloat(offerMatch[1].replace(",", "."));
        continue;
      }

      // Check attendee name line:
      // "1. Deaconess Zoe"
      // "4. Maria Tala  + 5 first timers"
      // "- Cacilda"
      const attendeeMatch = line.match(/^(?:\d+[\.\-\)]\s*|[-•*]\s*)?(.+?)(?:\s*\+\s*(\d+)\s*(?:first\s*timers?|ft|novos?))?$/i);
      if (attendeeMatch) {
        let name = (attendeeMatch[1] || "").trim();
        // Skip empty numbers or headers like "5." or "5"
        if (!name || /^\d+[\.\)]?$/.test(name) || /^(?:presencial|online|on-line|total|att|ft|nc)$/i.test(name)) {
          continue;
        }

        let isFT = false;
        if (attendeeMatch[2]) {
          ftCount += parseInt(attendeeMatch[2], 10);
        }
        if (/first\s*timer|ft|primeira\s*vez/i.test(name)) {
          isFT = true;
          name = name.replace(/\(?first\s*timers?\)?|\(?ft\)?|\(?primeira\s*vez\)?/gi, "").trim();
        }

        if (name && !/^\d+[\.\)]?$/.test(name)) {
          attendees.push({
            name,
            mode: currentMode,
            isFT,
            isNC: false
          });
        }
      }
    }

    const calculatedAttendance = Math.max(attendees.length, attendees.length + (ftCount > 0 && !attendees.some(a => a.isFT) ? ftCount : 0));
    const finalAttendance = attExplicit !== null ? Math.max(attExplicit, attendees.length) : calculatedAttendance;

    return {
      index: block.index,
      cellName: block.cellName,
      leaderName: block.leaderName,
      attendees,
      attendeesCount: attendees.length,
      attendance: finalAttendance,
      firstTimers: ftCount,
      newConverts: ncCount,
      offering,
      hasDetails: attendees.length > 0 || attExplicit !== null || ftCount > 0
    };
  });
}

const parsed = parseSmartWhatsAppCellReportText(sampleText);
console.log(`Parsed ${parsed.length} cells:`);
parsed.forEach(c => {
  console.log(`[${c.index}] "${c.cellName}" | Líder: "${c.leaderName}" | ATT: ${c.attendance} | FT: ${c.firstTimers} | NC: ${c.newConverts} | Attendees: ${c.attendees.map(a => a.name).join(", ")}`);
});
