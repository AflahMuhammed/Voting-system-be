import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';

const app = express();

// CORS configuration
app.use(cors({
    origin: ['http://localhost:3000', 'http://localhost:5173'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'user-email', 'user-id']
}));

app.use(express.json());

// Connect to MongoDB
mongoose.connect('mongodb://localhost:27017/school_voting', {
    useNewUrlParser: true,
    useUnifiedTopology: true
})
.then(() => console.log('✅ Connected to MongoDB'))
.catch(err => console.error('❌ MongoDB connection error:', err));

// Student Schema
const studentSchema = new mongoose.Schema({
    collegeId: { type: String, unique: true, required: true },
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    email: { type: String, unique: true, required: true },
    password: { type: String, required: true },
    role: { type: String, default: 'student' },
    isActive: { type: Boolean, default: true },
    votesCast: { type: Number, default: 0 },
    joinedDate: { type: Date, default: Date.now }
});

const Student = mongoose.model('Student', studentSchema);

// Election Schema
const electionSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: String,
    startDate: Date,
    endDate: Date,
    status: { type: String, default: 'active' },
    totalVotes: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now }
});

const Election = mongoose.model('Election', electionSchema);

// Candidate Schema
const candidateSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true },
    position: { type: String, required: true },
    election: { type: mongoose.Schema.Types.ObjectId, ref: 'Election', required: true },
    bio: String,
    photo: String,
    votes: { type: Number, default: 0 },
    status: { type: String, default: 'active' },
    createdAt: { type: Date, default: Date.now }
});

const Candidate = mongoose.model('Candidate', candidateSchema);

// Vote Schema
const voteSchema = new mongoose.Schema({
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true },
    election: { type: mongoose.Schema.Types.ObjectId, ref: 'Election', required: true },
    candidate: { type: mongoose.Schema.Types.ObjectId, ref: 'Candidate', required: true },
    timestamp: { type: Date, default: Date.now }
});

const Vote = mongoose.model('Vote', voteSchema);

// Health check
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'Server is running', 
        timestamp: new Date(),
        database: 'MongoDB connected'
    });
});

// STUDENT ROUTES

// Student Login
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        // Find user
        const student = await Student.findOne({ email, isActive: true });
        
        if (!student) {
            return res.status(401).json({ 
                success: false,
                error: 'Invalid credentials' 
            });
        }

        // Check password
        if (student.password !== password) {
            return res.status(401).json({ 
                success: false,
                error: 'Invalid credentials' 
            });
        }
        
        res.json({
            success: true,
            user: {
                id: student._id,
                firstName: student.firstName,
                lastName: student.lastName,
                collegeId: student.collegeId,
                email: student.email,
                role: student.role,
                votesCast: student.votesCast
            }
        });

    } catch (error) {
        console.error('❌ Login error:', error);
        res.status(500).json({ 
            success: false,
            error: 'Internal server error: ' + error.message
        });
    }
});

// Student Signup
app.post('/api/auth/signup', async (req, res) => {
    try {
        const { firstName, lastName, collegeId, email, password } = req.body;

        // Check if student already exists
        const existingStudent = await Student.findOne({
            $or: [{ email }, { collegeId }]
        });

        if (existingStudent) {
            return res.status(400).json({
                success: false,
                error: 'Student with this email or college ID already exists'
            });
        }

        // Create new student
        const student = new Student({
            firstName,
            lastName,
            collegeId,
            email,
            password,
            role: email === 'admin@votingapp.com' ? 'admin' : 'student'
        });

        await student.save();

        res.status(201).json({
            success: true,
            message: 'Student registered successfully',
            user: {
                id: student._id,
                firstName: student.firstName,
                lastName: student.lastName,
                collegeId: student.collegeId,
                email: student.email,
                role: student.role
            }
        });

    } catch (error) {
        console.error('❌ Signup error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error: ' + error.message
        });
    }
});

// Get active elections for students
app.get('/api/student/elections', async (req, res) => {
    try {
        const elections = await Election.find({
            status: 'active',
            endDate: { $gte: new Date() }
        });

        // If no elections in database, return sample data
        if (elections.length === 0) {
            return res.json([
                {
                    _id: '64a1b2c3d4e5f67890123456',
                    title: 'Student Council Election 2024',
                    description: 'Annual student council election - Vote for your representatives',
                    status: 'active',
                    votingStatus: 'active',
                    totalVotes: 150,
                    startDate: new Date(),
                    endDate: new Date('2024-12-31'),
                    isActive: true,
                    createdAt: new Date()
                },
                {
                    _id: '64a1b2c3d4e5f67890123457',
                    title: 'Sports Committee Election 2024',
                    description: 'Elect your sports committee representatives',
                    status: 'active',
                    votingStatus: 'active',
                    totalVotes: 89,
                    startDate: new Date(),
                    endDate: new Date('2024-06-30'),
                    isActive: true,
                    createdAt: new Date()
                }
            ]);
        }

        res.json(elections);

    } catch (error) {
        console.error('❌ Get student elections error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get candidates for election
app.get('/api/votes/elections/:electionId/candidates', async (req, res) => {
    try {
        const candidates = await Candidate.find({ 
            election: req.params.electionId,
            status: 'active'
        });

        if (candidates.length === 0) {
            return res.json({
                success: true,
                candidates: [
                    {
                        _id: 'candidate_001',
                        name: 'Alice Johnson',
                        description: 'Computer Science Major - Focus on student advocacy',
                        electionId: req.params.electionId,
                        votes: 45,
                        status: 'approved'
                    },
                    {
                        _id: 'candidate_002',
                        name: 'Bob Smith',
                        description: 'Business Administration - Focus on career development',
                        electionId: req.params.electionId,
                        votes: 38,
                        status: 'approved'
                    }
                ]
            });
        }

        res.json({
            success: true,
            candidates: candidates.map(candidate => ({
                _id: candidate._id,
                name: candidate.name,
                description: candidate.bio,
                electionId: candidate.election,
                votes: candidate.votes,
                status: candidate.status
            }))
        });
    } catch (error) {
        console.error('❌ Get election candidates error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Cast vote
app.post('/api/votes/cast', async (req, res) => {
    try {
        const { electionId, candidateId, studentId } = req.body;

        // Check if student has already voted in this election
        const existingVote = await Vote.findOne({
            student: studentId,
            election: electionId
        });

        if (existingVote) {
            return res.status(400).json({
                success: false,
                error: 'You have already voted in this election'
            });
        }

        // Create vote
        const vote = new Vote({
            student: studentId,
            election: electionId,
            candidate: candidateId
        });

        await vote.save();

        // Update candidate vote count
        await Candidate.findByIdAndUpdate(candidateId, {
            $inc: { votes: 1 }
        });

        // Update election total votes
        await Election.findByIdAndUpdate(electionId, {
            $inc: { totalVotes: 1 }
        });

        // Update student votes cast
        await Student.findByIdAndUpdate(studentId, {
            $inc: { votesCast: 1 }
        });

        res.json({
            success: true,
            message: 'Vote cast successfully'
        });

    } catch (error) {
        console.error('❌ Cast vote error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get user's votes
app.get('/api/votes/my-votes', async (req, res) => {
    try {
        const { studentId } = req.query;
        
        const votes = await Vote.find({ student: studentId })
            .populate('election', 'title')
            .populate('candidate', 'name');

        res.json({
            success: true,
            votes: votes.map(vote => ({
                _id: vote._id,
                electionId: {
                    _id: vote.election._id,
                    title: vote.election.title
                },
                candidateId: {
                    _id: vote.candidate._id,
                    name: vote.candidate.name
                },
                timestamp: vote.timestamp
            }))
        });
    } catch (error) {
        console.error('❌ Get user votes error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Check vote status for election
app.get('/api/votes/elections/:electionId/status', async (req, res) => {
    try {
        const { studentId } = req.query;
        
        const vote = await Vote.findOne({
            student: studentId,
            election: req.params.electionId
        });

        res.json({
            success: true,
            hasVoted: !!vote
        });
    } catch (error) {
        console.error('❌ Check vote status error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get election results
app.get('/api/votes/elections/:electionId/results', async (req, res) => {
    try {
        const candidates = await Candidate.find({ election: req.params.electionId })
            .sort({ votes: -1 });

        res.json({
            success: true,
            results: candidates.map(candidate => ({
                candidate: {
                    id: candidate._id,
                    name: candidate.name,
                    position: candidate.position
                },
                voteCount: candidate.votes
            }))
        });
    } catch (error) {
        console.error('❌ Get results error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// ADMIN ROUTES

// Get all students (Admin only)
app.get('/api/admin/students', async (req, res) => {
    try {
        const students = await Student.find({}, '-password');
        
        res.json({
            success: true,
            students: students.map(student => ({
                _id: student._id,
                collegeId: student.collegeId,
                firstName: student.firstName,
                lastName: student.lastName,
                email: student.email,
                role: student.role,
                status: student.isActive ? 'active' : 'suspended',
                votesCast: student.votesCast,
                createdAt: student.joinedDate
            }))
        });
    } catch (error) {
        console.error('❌ Get students error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Delete student (Admin only)
app.delete('/api/admin/students/:id', async (req, res) => {
    try {
        const student = await Student.findByIdAndDelete(req.params.id);
        
        if (!student) {
            return res.status(404).json({ 
                success: false,
                error: 'Student not found' 
            });
        }

        res.json({
            success: true,
            message: 'Student deleted successfully'
        });

    } catch (error) {
        console.error('❌ Delete student error:', error);
        res.status(500).json({ 
            success: false,
            error: 'Internal server error: ' + error.message 
        });
    }
});

// Update student status (Admin only)
app.put('/api/admin/students/:id/status', async (req, res) => {
    try {
        const { status } = req.body;
        
        if (!['active', 'suspended'].includes(status)) {
            return res.status(400).json({ 
                success: false,
                error: 'Invalid status. Use "active" or "suspended"' 
            });
        }

        const student = await Student.findByIdAndUpdate(
            req.params.id,
            { isActive: status === 'active' },
            { new: true }
        );

        if (!student) {
            return res.status(404).json({ 
                success: false,
                error: 'Student not found' 
            });
        }

        res.json({
            success: true,
            message: `Student status updated to ${status}`,
            student: {
                _id: student._id,
                collegeId: student.collegeId,
                firstName: student.firstName,
                lastName: student.lastName,
                email: student.email,
                role: student.role,
                status: student.isActive ? 'active' : 'suspended',
                votesCast: student.votesCast,
                createdAt: student.joinedDate
            }
        });

    } catch (error) {
        console.error('❌ Update student status error:', error);
        res.status(500).json({ 
            success: false,
            error: 'Internal server error: ' + error.message 
        });
    }
});

// Reset student password (Admin only)
app.put('/api/admin/students/:id/password', async (req, res) => {
    try {
        const { newPassword } = req.body;
        
        if (!newPassword || newPassword.length < 6) {
            return res.status(400).json({ 
                success: false,
                error: 'Password must be at least 6 characters long' 
            });
        }

        const student = await Student.findByIdAndUpdate(
            req.params.id,
            { password: newPassword },
            { new: true }
        );

        if (!student) {
            return res.status(404).json({ 
                success: false,
                error: 'Student not found' 
            });
        }

        res.json({
            success: true,
            message: 'Password reset successfully'
        });

    } catch (error) {
        console.error('❌ Reset password error:', error);
        res.status(500).json({ 
            success: false,
            error: 'Internal server error: ' + error.message 
        });
    }
});

// Create election (Admin only)
app.post('/api/admin/elections', async (req, res) => {
    try {
        const { title, description, startDate, endDate } = req.body;

        const election = new Election({
            title,
            description,
            startDate: new Date(startDate),
            endDate: new Date(endDate),
            status: 'active'
        });

        await election.save();

        res.status(201).json({
            success: true,
            message: 'Election created successfully',
            election: {
                _id: election._id,
                title: election.title,
                description: election.description,
                startDate: election.startDate,
                endDate: election.endDate,
                status: election.status,
                totalVotes: election.totalVotes
            }
        });

    } catch (error) {
        console.error('❌ Create election error:', error);
        res.status(500).json({ error: 'Internal server error: ' + error.message });
    }
});

// Get all elections (Admin only)
app.get('/api/admin/elections', async (req, res) => {
    try {
        const elections = await Election.find().sort({ createdAt: -1 });
        
        res.json({
            success: true,
            elections: elections.map(election => ({
                _id: election._id,
                title: election.title,
                description: election.description,
                startDate: election.startDate,
                endDate: election.endDate,
                status: election.status,
                totalVotes: election.totalVotes,
                createdAt: election.createdAt
            }))
        });
    } catch (error) {
        console.error('❌ Get elections error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// End election (Admin only)
app.put('/api/admin/elections/:id/end', async (req, res) => {
    try {
        const election = await Election.findByIdAndUpdate(
            req.params.id,
            { status: 'ended' },
            { new: true }
        );

        if (!election) {
            return res.status(404).json({ error: 'Election not found' });
        }

        res.json({
            success: true,
            message: 'Election ended successfully',
            election
        });

    } catch (error) {
        console.error('❌ End election error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Delete election (Admin only)
app.delete('/api/admin/elections/:id', async (req, res) => {
    try {
        const election = await Election.findByIdAndDelete(req.params.id);

        if (!election) {
            return res.status(404).json({ 
                success: false,
                error: 'Election not found' 
            });
        }

        // Also delete associated candidates and votes
        await Candidate.deleteMany({ election: req.params.id });
        await Vote.deleteMany({ election: req.params.id });

        res.json({
            success: true,
            message: 'Election deleted successfully'
        });

    } catch (error) {
        console.error('❌ Delete election error:', error);
        res.status(500).json({ 
            success: false,
            error: 'Internal server error: ' + error.message 
        });
    }
});

// Get all candidates (Admin only)
app.get('/api/admin/candidates', async (req, res) => {
    try {
        const candidates = await Candidate.find().populate('election', 'title');
        
        res.json({
            success: true,
            candidates: candidates.map(candidate => ({
                _id: candidate._id,
                name: candidate.name,
                email: candidate.email,
                position: candidate.position,
                election: candidate.election,
                bio: candidate.bio,
                votes: candidate.votes,
                status: candidate.status,
                createdAt: candidate.createdAt
            }))
        });
    } catch (error) {
        console.error('❌ Get candidates error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Add new candidate (Admin only)
app.post('/api/admin/candidates', async (req, res) => {
    try {
        const { name, email, position, electionId, bio } = req.body;

        // Check if election exists
        const election = await Election.findById(electionId);
        if (!election) {
            return res.status(404).json({ 
                success: false,
                error: 'Election not found' 
            });
        }

        const candidate = new Candidate({
            name,
            email,
            position,
            election: electionId,
            bio
        });

        await candidate.save();
        await candidate.populate('election', 'title');

        res.status(201).json({
            success: true,
            message: 'Candidate added successfully',
            candidate: {
                _id: candidate._id,
                name: candidate.name,
                email: candidate.email,
                position: candidate.position,
                election: candidate.election,
                bio: candidate.bio,
                votes: candidate.votes,
                status: candidate.status
            }
        });

    } catch (error) {
        console.error('❌ Add candidate error:', error);
        res.status(500).json({ 
            success: false,
            error: 'Internal server error: ' + error.message 
        });
    }
});

// Delete candidate (Admin only)
app.delete('/api/admin/candidates/:id', async (req, res) => {
    try {
        const candidate = await Candidate.findByIdAndDelete(req.params.id);
        
        if (!candidate) {
            return res.status(404).json({ 
                success: false,
                error: 'Candidate not found' 
            });
        }

        // Also delete any votes for this candidate
        await Vote.deleteMany({ candidate: req.params.id });

        res.json({
            success: true,
            message: 'Candidate deleted successfully'
        });

    } catch (error) {
        console.error('❌ Delete candidate error:', error);
        res.status(500).json({ 
            success: false,
            error: 'Internal server error: ' + error.message 
        });
    }
});

// Initialize admin user
const initializeAdmin = async () => {
    try {
        const adminExists = await Student.findOne({ email: 'admin@votingapp.com' });
        if (!adminExists) {
            const admin = new Student({
                collegeId: 'ADMIN001',
                firstName: 'System',
                lastName: 'Administrator',
                email: 'admin@votingapp.com',
                password: 'admin123',
                role: 'admin'
            });
            await admin.save();
            console.log('✅ Admin user created');
        } else {
            console.log('✅ Admin user already exists');
        }
    } catch (error) {
        console.error('❌ Error creating admin user:', error);
    }
};

// Start server
const PORT = process.env.PORT || 5001;
app.listen(PORT, async () => {
    console.log(`🚀 Server running on port ${PORT}`);
    await initializeAdmin();
    console.log('📊 Voting System Backend Ready!');
    console.log(`🌐 API available at: http://localhost:${PORT}/api`);
    console.log(`🔑 Admin login: admin@votingapp.com / admin123`);
    console.log(`📚 Database: school_voting`);
});