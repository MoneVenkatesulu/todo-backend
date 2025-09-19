const express = require("express");
const { open } = require("sqlite");
const sqlite3 = require("sqlite3");
const path = require("path");
const { isValid, format } = require("date-fns");

const app = express();
app.use(express.json());

let db = null;
const dbPath = path.join(__dirname, "todoApplication.db");
const PORT = 3000;

const initializeDBandServer = async () => {
  try {
    db = await open({
      filename: dbPath,
      driver: sqlite3.Database,
    });

    await db.exec(`
      CREATE TABLE IF NOT EXISTS todo (
        id INTEGER PRIMARY KEY,
        todo TEXT NOT NULL,
        priority TEXT NOT NULL,
        status TEXT NOT NULL,
        category TEXT NOT NULL,
        due_date TEXT NOT NULL
      );
    `);

    app.listen(PORT, () => {
      console.log(`Server Running at http://localhost:${PORT}/`);
    });
  } catch (error) {
    console.log(`DB Error: ${error.message}`);
    process.exit(1);
  }
};
initializeDBandServer();

const caseConversion = (obj) => ({
  id: obj.id,
  todo: obj.todo,
  priority: obj.priority,
  status: obj.status,
  category: obj.category,
  dueDate: obj.due_date,
});

const validateScenrios = (request, response, next) => {
  let category;
  let priority;
  let status;
  let dueDate;
  if (Object.keys(request.query).length > 0) {
    ({ category, priority, status, date: dueDate } = request.query);
  } else {
    ({ category, priority, status, dueDate } = request.body);
  }

  if (
    category !== undefined &&
    !["WORK", "HOME", "LEARNING"].includes(category)
  ) {
    response.status(400);
    return response.send("Invalid Todo Category");
  }
  if (priority !== undefined && !["HIGH", "MEDIUM", "LOW"].includes(priority)) {
    response.status(400);
    return response.send("Invalid Todo Priority");
  }
  if (
    status !== undefined &&
    !["TO DO", "IN PROGRESS", "DONE"].includes(status)
  ) {
    response.status(400);
    return response.send("Invalid Todo Status");
  }

  if (dueDate !== undefined && !isValid(new Date(dueDate))) {
    response.status(400);
    return response.send("Invalid Due Date");
  }

  next();
};

// API 1

app.get("/todos/all/", async (request, response) => {
  const getTodoQuery = `SELECT * FROM todo;`;
  const result = await db.all(getTodoQuery);
  const allTodos = result.map((obj) => caseConversion(obj));
  response.send(allTodos);
});

// API 2

app.get("/todos/", validateScenrios, async (request, response) => {
  const {
    search_q = "",
    category = "",
    priority = "",
    status = "",
  } = request.query;
  const getAllTodosQuery = `
    SELECT *
    FROM 
      todo
    WHERE 
        todo LIKE '%' || ? || '%'
        AND category LIKE '%' || ? || '%'
        AND priority LIKE '%' || ? || '%'
        AND status LIKE '%' || ? || '%';
  `;
  const result = await db.all(getAllTodosQuery, [
    search_q,
    category,
    priority,
    status,
  ]);
  const allTodos = result.map((obj) => caseConversion(obj));
  response.send(allTodos);
});

// API 3

app.get("/todos/:todoId/", async (request, response) => {
  const { todoId } = request.params;
  const getTodoQuery = `SELECT * FROM todo WHERE id = ?;`;
  const todo = await db.get(getTodoQuery, [todoId]);
  response.send(caseConversion(todo));
});

// API 4

app.get("/agenda/", validateScenrios, async (request, response) => {
  const { date } = request.query;
  const formatedDate = format(new Date(date), "yyyy-MM-dd");

  const getAllTodosQuery = `SELECT * FROM todo WHERE due_date = ?;`;

  const result = await db.all(getAllTodosQuery, [formatedDate]);
  const allTodos = result.map((obj) => caseConversion(obj));
  response.send(allTodos);
});

// API 5

app.post("/todos/", validateScenrios, async (request, response) => {
  const { id, todo, priority, status, category, dueDate } = request.body;
  const formatedDate = format(new Date(dueDate), "yyyy-MM-dd");

  const addTodoQuery = `
    INSERT INTO todo (id, todo, priority, status, category, due_date)
    VALUES (?, ?, ?, ?, ?, ?);
  `;
  await db.run(addTodoQuery, [
    id,
    todo,
    priority,
    status,
    category,
    formatedDate,
  ]);
  response.send("Todo Successfully Added");
});

// API 6

app.put("/todos/:todoId/", validateScenrios, async (request, response) => {
  const { todoId } = request.params;
  const prevTodoQuery = `SELECT * FROM todo WHERE id = ?;`;
  const prevTodo = await db.get(prevTodoQuery, [todoId]);

  const {
    todo = prevTodo.todo,
    priority = prevTodo.priority,
    status = prevTodo.status,
    category = prevTodo.category,
    dueDate = prevTodo.due_date,
  } = request.body;

  const formatedDate = format(new Date(dueDate), "yyyy-MM-dd");

  const updateTodoQuery = `
    UPDATE todo
    SET 
      todo = ?, 
      priority = ?, 
      status = ?, 
      category = ?, 
      due_date = ?
    WHERE 
      id = ?;
  `;
  await db.run(updateTodoQuery, [
    todo,
    priority,
    status,
    category,
    formatedDate,
    todoId,
  ]);

  if (todo !== prevTodo.todo) {
    response.send("Todo Updated");
  } else if (priority !== prevTodo.priority) {
    response.send("Priority Updated");
  } else if (status !== prevTodo.status) {
    response.send("Status Updated");
  } else if (category !== prevTodo.category) {
    response.send("Category Updated");
  } else if (formatedDate !== prevTodo.due_date) {
    response.send("Due Date Updated");
  }
});

// API 7

app.delete("/todos/:todoId/", async (request, response) => {
  const { todoId } = request.params;
  const deleteTodoQuery = `DELETE FROM todo WHERE id = ?;`;
  await db.run(deleteTodoQuery, [todoId]);

  response.send("Todo Deleted");
});

module.exports = app;
