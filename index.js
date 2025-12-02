//require the express
const express = require('express');
const app = express();

//require the port
const PORT = 4500;

//require the path module
const path = require('path');

//require mysql promise version
const mysql = require('mysql2/promise');

//middleware
app.use(express.urlencoded({ extended: true }));

//set view engine
app.set("view engine", "ejs");

//create async connection
let con;

(async () => {
    try {
        con = await mysql.createConnection({
            host: '127.0.0.1',
            user: 'root',
            password: '12341234',
            database: 'studentdb'
        });

        console.log("Connected to the Database");

        // Start the server only after DB connection
        app.listen(PORT, () => {
            console.log(`Server running at http://localhost:${PORT}`);
        });

    } catch (err) {
        console.error("Database connection failed:", err);
    }
})();

//--------------------------------------
// ROUTES
//--------------------------------------

//Home
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'welcome.html'));
});

//Login Page
app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'login.html'));
});

//--------------------------------------
// LOGIN WITH ASYNC/AWAIT
//--------------------------------------
app.post('/login', async (req, res) => {
    const { username, password } = req.body;

    try {
        const sql = 'SELECT * FROM login WHERE name=? AND password=?';
        const [results] = await con.execute(sql, [username, password]);

        if (results.length > 0) {
            return res.sendFile(path.join(__dirname, 'views', 'dashborad.html'));
        } else {
            return res.status(401).send("<h1>Invalid Username or Password</h1>");
        }

    } catch (err) {
        console.error("Login error:", err);
        res.status(500).send("<h1>Server Error during login</h1>");
    }
});

//--------------------------------------
// SIGNUP PAGE
//--------------------------------------
app.get('/signup', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'signup.html'));
});

//--------------------------------------
// SIGNUP WITH ASYNC/AWAIT
//--------------------------------------
app.post('/signup', async (req, res) => {
    const { name, email, role, password, cpass } = req.body;

    if (password !== cpass) {
        return res.send("Passwords do not match");
    }

    try {
        //Check email exists
        const checkSql = 'SELECT * FROM login WHERE email = ?';
        const [exists] = await con.execute(checkSql, [email]);

        if (exists.length > 0) {
            return res.send("Username And Email Already Exist");
        }

        //Insert new user
        const insertSql = 'INSERT INTO login (name,email,role,password) VALUES (?,?,?,?)';
        await con.execute(insertSql, [name, email, role, password]);

        res.send("Signup Successful!");

    } catch (err) {
        console.error("Signup error:", err);
        res.send("Error during signup");
    }
});

//--------------------------------------
// ADD STUDENT
//--------------------------------------
app.get('/Add', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'Add.html'));
});

//--------------------------------------
// ADD STUDENT WITH ASYNC/AWAIT
//--------------------------------------
app.post('/Add', async (req, res) => {
    const { id, name, address, Phone,email } = req.body;

    try {
        const checkSql = 'SELECT * FROM students WHERE id=?';
        const [exists] = await con.execute(checkSql, [id]);

        if (exists.length > 0) {
            return res.send(`
                <script>
                    alert("Student ID Already in USE!");
                    window.location.href = "/Add";
                </script>
            `);
        }

        const insertSql = 'INSERT INTO students (id,name,Address,Phone,Email) VALUES (?,?,?,?,?)';
        await con.execute(insertSql, [id, name, address, Phone,email]);

        res.send(`
            <script>
                alert("Data inserted successfully!");
                window.location.href = "/Add";
            </script>
        `);

    } catch (err) {
        console.error("Error inserting student:", err);
        res.send("Failed to insert student");
    }
});

//--------------------------------------
// VIEW STUDENTS
//--------------------------------------
app.get("/View", async (req, res) => {
    try {
        const sql = "SELECT * FROM students";
        const [result] = await con.execute(sql);
        res.render("View", { students: result });
    } catch (err) {
        console.error(err);
        res.send("Error loading students");
    }
});

//--------------------------------------
// ENTER MARKS PAGE
//--------------------------------------
app.get('/EnterMarks', async (req, res) => {
   try {
      const [students] = await con.execute("SELECT * from students");
      const [courses] = await con.execute("SELECT * from courses");
      const [subjects] = await con.execute("SELECT *  FROM subjects");

      res.render("EnterMarks", { 
         students, 
         courses, 
         subjects 
      });

   } catch (err) {
      console.error(err);
      res.send("Error Loading Details");
   }
});

app.post('/Marks', async (req, res) => {
    try {
        const { studentid, course, subject, marks } = req.body;

        // Insert into marks table
        const sql = `
            INSERT INTO marks (studentid, courseid, subject, marks)
            VALUES (?, ?, ?, ?)
        `;

        await con.execute(sql, [studentid, course, subject, marks]);

        return res.send(`
                <script>
                    alert("Data Added Succesfully!");
                    window.location.href = "/EnterMarks";
                </script>
            `);

    } catch (err) {
        console.error(err);
        res.send("Error inserting marks.");
    }
});
//--------------------------------------
// VIEW REPORT
//--------------------------------------
app.get('/Report',async (req,res)=>{
       try {
      const [students] = await con.execute("SELECT * from students");
      const [courses] = await con.execute("SELECT * from courses");
      const [subjects] = await con.execute("SELECT *  FROM subjects");
      res.render("Report", { 
         students, 
         courses, 
         subjects 
      });

   } catch (err) {
      console.error(err);
      res.send("Error Loading Details");
   }
})
