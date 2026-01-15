/* วิชา: ความรู้ทั่วไป */
const questionPool = [
    {
        id: 1,
        text: "สกุลเงินของประเทศญี่ปุ่นคืออะไร?",
        options: ["วอน", "ดอลลาร์", "หยวน", "เยน"],
        correct: 3
    },
    {
        id: 2,
        text: "สัตว์ประจำชาติของไทยคืออะไร?",
        options: ["เสือ", "ช้าง", "ม้า", "สิงโต"],
        correct: 1
    },
    {
        id: 3,
        text: "ASEAN มีสมาชิกกี่ประเทศ?",
        options: ["8", "9", "10", "11"],
        correct: 2
    }
    // เพิ่มข้อ 4, 5, 6... ต่อตรงนี้
];
window.loadedQuestions = questionPool;