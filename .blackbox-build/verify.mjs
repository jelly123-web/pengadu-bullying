import {FileBlob,SpreadsheetFile} from '@oai/artifact-tool';
const w=await SpreadsheetFile.importXlsx(await FileBlob.load('C:\\Users\\HP\\Downloads\\laravel\\hosting\\ngadu buli\\Blackbox_Testing_Ruang_Aman.xlsx'));
const s=w.worksheets.getItem('Blackbox Testing'); console.log(JSON.stringify({range:s.getUsedRange().address,header:s.getRange('A3:F3').values[0],first:s.getRange('A4:F4').values[0],last:s.getRange('A103:F103').values[0]}));
