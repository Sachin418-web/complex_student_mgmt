// 📌require the express
const express = require('express');
const app = express();
// 📌require the port
const PORT = 4500;
// 📌require the path module
const path = require('path');
// 📌 require the .env file
require('dotenv').config();
// 📌require the cookie and jwt or bcrypt
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const cookieParser = require("cookie-parser");
// 📌use middleware
app.use(express.json()); // JSON body ke liye
app.use(express.urlencoded({ extended: true })); // form data ke liye
app.use(express.static(path.join(__dirname, 'public')));



app.use(cookieParser());
//Middleware – Authentication (Login Required)

// 📌set view engine
app.set('view engine', 'ejs');

// 📌require mysql promise version
const mysql = require('mysql2/promise');
const { render } = require('ejs');
let con;
//--------------------------------------
// CONNECT DATABASE USING ASYNC/AWAIT
//--------------------------------------
(async () => {
    try {
        con = await mysql.createPool({
            host: '127.0.0.1',
            user: 'root',
            password: '12341234',
            database: 'studentdb',
             waitForConnections: true,
             connectionLimit: 10,
        });

        console.log("Connected to Database");

        app.listen(PORT, () => {
            console.log(`Server running at http://localhost:${PORT}`);
        });

    } catch (err) {
        console.log("Database Connection Failed:", err);
    }
})();


//--------------------------------------
// ROUTES
//--------------------------------------

//Home
app.get('/', (req, res) => {
   res.render("welcome");
});

//Login Page
app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'login.html'));
});
//--------------------------------------
// LOGIN WITH ASYNC/AWAIT
//--------------------------------------
const auth = (req, res, next) => {
    const token = req.cookies.token;

    if (!token) {
        return res.redirect("/welcome");
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;   // 👈 THIS LINE IS CRITICAL
        next();
    } catch (err) {
        return res.redirect("/welcome");
    }
};


app.post('/login', async (req, res) => {
    const { name, password } = req.body;
    try {
        const [rows] = await con.execute(
            'SELECT * FROM login WHERE name = ?',
            [name]
        );

        if (rows.length === 0) {
            return res.send(`<script>alert("User not found"); window.location.href="/login";</script>`);
        }

        const user = rows[0];

        let isPasswordCorrect = false;

        if (user.password.startsWith("$2b$")) {
            isPasswordCorrect = await bcrypt.compare(password, user.password);
        } else {
            isPasswordCorrect = password === user.password;
        }

        if (!isPasswordCorrect) {
            return res.send(`<script>alert("Invalid Password"); window.location.href="/login";</script>`);
        }

        // Create Token
        const token = jwt.sign(
        {
        id: user.id,
        name: user.name,   // 👈 username added
        email:user.email,
        role: user.role
        },
         process.env.JWT_SECRET,
        { expiresIn: "1h" }
        );


        // ✅ Store in cookie
        res.cookie("token", token, {
            httpOnly: true,
            maxAge: 60 * 60 * 1000
        });

        // ✅ Redirect
        if (user.role === "faculty") {
            return res.redirect("/dashborad");
        }

        if (user.role === "student") {
            return res.redirect("/userProfile");
        }

        res.send("Role not assigned");

    } catch (err) {
        console.log(err);
        res.status(500).send("Login Error");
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
        return res.send(`<script>
                    alert("Password Not Match");
                    window.location.href = "/signup";
                </script>`);
    }
    try {
        //Check email exists
        const [exists] = await con.execute('SELECT * FROM login WHERE email = ?', [email]);
        if (exists.length > 0) {
            return res.send(`<script>
                alert("Username And Email Already Exist");
                window.location.href="/signup";
                </script>`);
        }
        //Insert new user
        const insertSql = 'INSERT INTO login (name,email,role,password) VALUES (?,?,?,?)';
        //creata a hash password to Store Password Encrypted 🔐
        const hashPassword = await bcrypt.hash(password,10);
        await con.execute(insertSql, [name, email, role, hashPassword]);
        res.send(`<script>
            alert("Signup Successful!");
            window.location.href="/welcome";
            </script>`);
    } catch (err) {
        console.error("Signup error:", err);
        res.send("Error during signup");
    }
});
//-----------ADMIN---------------------//
app.get('/dashborad', auth , (req, res) => {
    res.sendFile(path.join(__dirname, "views", "dashborad.html"));    
});
//--------------------------------------
// ADD STUDENT
//--------------------------------------
app.get('/Add', auth, (req, res) => {
    res.sendFile(path.join(__dirname, 'views', 'Add.html'));
});
//--------------------------------------
// ADD STUDENT WITH ASYNC/AWAIT
//--------------------------------------
app.post('/Add', auth, async (req, res) => {
    const { id, name, address, Phone, email,image,course } = req.body;
    try {
        const [exists] = await con.execute('SELECT * FROM students WHERE id=?', [id]);
        if (exists.length > 0) {
            return res.send(`
                <script>
                    alert("Student ID Already in USE!");
                    window.location.href = "/Add";
                </script>
            `);
        }
        const insertSql = 'INSERT INTO students (id,name,Address,Phone,Email,images,courses) VALUES (?,?,?,?,?,?,?)';
        await con.execute(insertSql, [id, name, address, Phone, email, image, course]);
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
app.get("/View", auth, async (req, res) => {
    try {
       const [result] = await con.execute(
  "SELECT * FROM students"
);

        res.render("View", { students: result });
    } catch (err) {
        console.error(err);
        res.send("Error loading students");
    }
});

//--------------------------------------
// ENTER MARKS PAGE
//--------------------------------------
app.get('/EnterMarks', auth, async (req, res) => {
    try {
        const [students] = await con.execute("SELECT * from students");
        const [courses] = await con.execute("SELECT * from courses");
        const [subjects] = await con.execute("SELECT * FROM subjects");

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
//--------------------------------------
// INSERT MARKS
//--------------------------------------
app.post('/Marks', auth, async (req, res) => {
    try {
        const { studentid, course, subject, marks, term } = req.body;

        const sql = `
            INSERT INTO marks (studentid, courseid, subject, marks, units)
            VALUES (?, ?, ?, ?, ?)
        `;

        await con.execute(sql, [
            studentid,
            course,
            subject,
            marks,
            term
        ]);

        res.send(`
            <script>
                alert("Data Added Successfully!");
                window.location.href = "/EnterMarks";
            </script>
        `);

    } catch (err) {
        console.error(err);
        res.send("Error inserting marks.");
    }
});
//----------------
// view Report 
//----------------
// GET route: show dropdown of all students
app.get('/Report', auth, async (req, res) => {
  try {
    const [students] = await con.execute("SELECT * FROM students");
    res.render("Report", {
      students,   // list of all students for dropdown
      student: null, // no single student yet
      courses: [],
      subjects: [],
      marks: []
    });
  } catch (err) {
    console.error(err);
    res.send("Error Loading Details");
  }
});
// POST route: generate report for selected student
app.post("/Report", async (req, res) => {
  try {
    const { id } = req.body;
    // Get student by ID
    const [rows] = await con.execute('SELECT * FROM students WHERE id=?', [id]);
    const student = rows[0];
    // Get marks for that student
    const [marks] = await con.execute('SELECT * FROM marks WHERE studentid=?', [id]);
    // --- Group by course ---
    let courseMap = {};
    marks.forEach(m => {
      if (!courseMap[m.courseid]) {
        courseMap[m.courseid] = { courseid: m.courseid, subjects: [], total: 0 };
      }
      courseMap[m.courseid].subjects.push({ subject: m.subject, marks: m.marks });
      courseMap[m.courseid].total += m.marks;
    });
    // Convert to array
    let courseData = Object.values(courseMap);
    // --- Calculate overall totals ---
    let totalMarks = 0;
    let maxMarks = 0;
    courseData.forEach(c => {
      totalMarks += c.total;   // ✅ yaha += hona chahiye, overwrite nahi
      maxMarks += c.subjects.length * 100; // assuming each subject out of 100
    });
    let average = courseData.length > 0 ? (totalMarks / maxMarks) * 100 : 0;
    // Grade logic
    let grade;
    if (average >= 90) grade = "A+";
    else if (average >= 80) grade = "A";
    else if (average >= 70) grade = "B";
    else if (average >= 60) grade = "C";
    else grade = "D";
    res.render("Report", {
      students: [],   // dropdown ke liye agar chahiye to students list bhi bhej sakte ho
      student,
      marks,
      courseData,
      totalMarks,
      maxMarks,
      average,
      grade
    });
  } catch (err) {
    console.log(err);
    res.send(`
      <script>
        alert("Error");
        window.location.href="/Report";
      </script>
    `);
  }
});
//-------
// TOP 3 ROUTES
//------
app.get('/Top3', auth, async (req, res) => {
    try {
        const [top3] = await con.execute(`
            SELECT 
                s.id, 
                s.name, 
                SUM(m.marks) AS total_marks,
                COUNT(m.marks) AS total_subjects,
                ROUND(AVG(m.marks),2) AS average_marks
            FROM marks m
            JOIN students s ON m.studentid = s.id
            GROUP BY s.id, s.name
            ORDER BY average_marks DESC
            LIMIT 3;
        `);

        res.render("Top3", { top3 });

    } catch (err) {
        console.log(err);
        res.send(`<script>alert("Error while fetching Top 3 students");
            window.location.href="/Top3";
            </script>`);
    }
});
//----------
// DELETE ROUTE 
//----------
app.get('/Delete', auth, async(req,res)=>{
    try {
        const [deleteStudent] = await con.execute("SELECT * FROM students ");
        res.render("Delete",{ deleteStudent });
    }
    catch (err) {
        console.log(err)
        res.send(`<script>
            alert("Error Fatching Student ID")
            window.location.href="/Delete";
            </script>`);

    }
});
app.post('/delete', async (req, res) => {
    try {
        const { deleteid } = req.body;
        const sql = 'DELETE FROM students WHERE id=?';
        
        const [result] = await con.execute(sql, [deleteid]);

        if (result.affectedRows > 0) {
            res.send(`<script>
                alert("USER DELETED SUCCESSFULLY");
                window.location.href="/Delete";
            </script>`);
        } else {
            res.send(`<script>
                alert("No user found with this ID");
                window.location.href="/Delete";
            </script>`);
        }

    } catch (err) {
        console.log(err);
        res.send(`<script>
            alert("Error while deleting user");
            window.location.href="/Delete";
        </script>`);
    }
});
//--------
//----------Exit the window
//----------
app.get('/exit', auth, async (req, res) => {
    try {
        // Cookie delete
        res.clearCookie("token");   // <-- yaha token ya jo bhi cookie ka naam hai

        // Disable caching so user can't go back
        res.setHeader("Cache-Control", "no-store");

        // Redirect to welcome page
        res.redirect('/welcome');
    } catch (err) {
        console.log(err);
    }
});
app.get('/welcome', (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.render("welcome");
});
//-------------ADMIN-------------//



//-------------STUDENT-----------//
//----UserProfile Page----------
app.get('/userProfile', auth,  (req, res) => {
    console.log(req.user);
    res.render("userProfile",{
        student:  req.user
       
    })
});
//------profile Page-----//
app.get('/profile', auth, async (req, res) => {
    try {
        const email = req.user.email; // JWT se aa raha hai

        const [rows] = await con.execute(
            "SELECT * FROM students WHERE email = ?",
            [email]
        );

        if (rows.length === 0) {
            return res.send("Student record not found");
        }

        res.render("profile", {
            user: rows[0]
        });

    } catch (err) {
        console.log(err);
        res.status(500).send("Database Error");
    }
});
app.get('/profile/edit', auth, async (req, res) => {
     try {
        const email = req.user.email; // JWT se aa raha hai

        const [rows] = await con.execute(
            "SELECT * FROM students WHERE email = ?",
            [email]
        );

        res.render("edit", {
            user: rows[0],
            success:false
        });

    } catch (err) {
        console.log(err);
        res.status(500).send("Database Error");
    }
});
app.post('/profile/update', auth, async (req, res) => {
    // 1. Get the current (old) email from the logged-in user's token/session
    const oldEmail = req.user.email; 
    const { name, email, phone, address, courses } = req.body;

    // Get a dedicated connection for the transaction
    const connection = await con.getConnection();

    try {
        await connection.beginTransaction();

        // 2. Update the main student details
        // Note: We use JSON.stringify(courses) assuming 'courses' is stored as a string/JSON in DB
        await connection.execute(
            `UPDATE students 
             SET name=?, email=?, phone=?, address=?, courses=? 
             WHERE email=?`,
            [name, email, phone, address, JSON.stringify(courses), oldEmail]
        );

        // 3. If the email was changed, we must update the login table too
        if (email !== oldEmail) {
            await connection.execute(
                `UPDATE login SET email=? WHERE email=?`,
                [email, oldEmail]
            );
            
            // IMPORTANT: If you use Cookies/Sessions, update the session email here.
            // If you use JWT, the user usually needs to re-login to get a new token with the new email.
             req.user.email = email; 
        }

        await connection.commit();
        
        // 4. Redirect to the GET route to render the updated page
        res.redirect("/profile");

    } catch (err) {
        await connection.rollback(); // Undo changes if error occurs
        console.error("Update error:", err);
        res.status(500).send("Update failed: " + err.message);
    } finally {
        connection.release(); // Always release the connection back to the pool
    }
});
app.get('/profile', auth, async (req, res) => {
    try {
        // Use the email from the authenticated user to find their data
        const userEmail = req.user.email;

        const [rows] = await con.execute(
            `SELECT * FROM students WHERE email = ?`, 
            [userEmail]
        );

        // Check if user exists
        if (rows.length === 0) {
            return res.status(404).send("Student not found");
        }

        const student = rows[0];

        // Parse courses back to JSON if it was stored as a string
        let courseList = [];
        try {
            courseList = typeof student.courses === 'string' 
                ? JSON.parse(student.courses) 
                : student.courses;
        } catch (e) {
            courseList = []; // Fallback if parsing fails
        }

        // Render the profile.ejs file and pass the student data
        res.render("profile", { 
            student: student,
            courses: courseList 
        });

    } catch (err) {
        console.error(err);
        res.status(500).send("Error fetching profile");
    }
});
app.get('/performance', auth, async (req, res) => {
  try {
    const email = req.user.email;

    // 1️⃣ studentid find karo
    const [student] = await con.execute(
      "SELECT id FROM students WHERE email = ?",
      [email]
    );

    if (student.length === 0) {
      return res.send("Student not found");
    }

    const studentId = student[0].id;

    // 2️⃣ default Term 1 ka data
    const [marks] = await con.execute(
      "SELECT subject, marks, Units FROM marks WHERE studentid = ? AND Units = ?",
      [studentId, "Term 1"]
    );

    res.render("performance", { marks });
  } catch (err) {
    console.log(err);
    res.send("Error loading performance");
  }
});
app.get("/api/performance/:unit", auth, async (req, res) => {
  try {
    const email = req.user.email;
    const unit = req.params.unit;

    const [student] = await con.execute(
      "SELECT id FROM students WHERE email = ?",
      [email]
    );

    const studentId = student[0].id;

    const [marks] = await con.execute(
      "SELECT subject, marks FROM marks WHERE studentid = ? AND Units = ?",
      [studentId, unit]
    );

    res.json(marks);
  } catch (err) {
    console.log(err);
    res.json([]);
  }
});
//---------Create a Api to print Student Marksheet-------//
app.get("/performance/marksheet", auth, async (req, res) => {
  try {
    console.log("User from token:", req.user);

    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: "User not authenticated"
      });
    }

     const email = req.user.email; // JWT se aa raha hai
    console.log(email);

    const [studentRows] = await con.execute(
      "SELECT * FROM students WHERE id = ?",
      [userId]
    );

    console.log("Student Rows:", studentRows);

    const [marksRows] = await con.execute(
      "SELECT * FROM marks WHERE student_id = ?",
      [userId]
    );

    console.log("Marks Rows:", marksRows);

    res.render("marksheet", {
      student: studentRows[0],
      marks: marksRows
    });

  } catch (error) {
    console.error("❌ Marksheet Error FULL:", error);
    res.status(500).json({
      success: false,
      error: error.message   // 👈 THIS IS IMPORTANT
    });
  }
});







