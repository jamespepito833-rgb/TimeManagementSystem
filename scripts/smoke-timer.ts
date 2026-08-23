/** Temp functional smoke test for the timer state machine. Deleted after run. */
import { MongoClient } from 'mongodb';
import { ensureDatabase } from '../src/lib/server/collections';

const uri = process.env.MONGODB_URI ?? 'mongodb://localhost:27017/TimeManagementDB';
const client = new MongoClient(uri);

try {
	await client.connect();
	const db = client.db('TimeManagementDB');
	await ensureDatabase(db);

	const users = db.collection('users');
	const projects = db.collection('projects');
	const tasks = db.collection('tasks');
	const sessions = db.collection('time_sessions');

	const now = new Date();
	const user = { email: 'smoke-test@example.com', username: 'smoke-test', timezone: 'UTC' };
	await users.deleteMany({ email: user.email });
	const u = await users.insertOne({ ...user, passwordHash: 'x', isActive: true, createdAt: now, updatedAt: now });

	const p = await projects.insertOne({
		userId: u.insertedId, name: 'Smoke Project', status: 'active',
		totalTrackedMs: 0, taskCounts: { total: 0, completed: 0 }, createdAt: now, updatedAt: now
	});
	const t = await tasks.insertOne({
		userId: u.insertedId, projectId: p.insertedId, title: 'Smoke Task',
		status: 'todo', priority: 'medium', timeSpentMs: 0, activeSessionId: null,
		statusHistory: [], order: 0, createdAt: now, updatedAt: now
	});
	await projects.updateOne({ _id: p.insertedId }, { $inc: { 'taskCounts.total': 1 } });

	// exercise the real repository code
	const ts = await import('../src/lib/server/repositories/time-sessions');
	const uid = u.insertedId;
	const tid = t.insertedId;

	const started = await ts.startTimer(uid, tid);
	console.log('start:', started.status, '| activeSessionId set:', (await tasks.findOne({ _id: tid })).activeSessionId !== null);

	try {
		await ts.startTimer(uid, tid);
		console.log('double-start on same task: NOT blocked (BUG)');
	} catch {
		console.log('double-start on same task: blocked OK');
	}

	const other = await tasks.insertOne({
		userId: uid, projectId: null, title: 'Other Task', status: 'todo',
		priority: 'medium', timeSpentMs: 0, activeSessionId: null,
		statusHistory: [], order: 1, createdAt: now, updatedAt: now
	});
	try {
		await ts.startTimer(uid, other.insertedId);
		console.log('second concurrent timer for user: NOT blocked (BUG)');
	} catch {
		console.log('second concurrent timer for user: blocked by unique index OK');
	}

	await new Promise((r) => setTimeout(r, 1200));
	const paused = await ts.pauseTimer(uid, started._id);
	console.log('pause:', paused.status, '| elapsedMs:', paused.elapsedMs);

	await new Promise((r) => setTimeout(r, 300));
	const resumed = await ts.resumeTimer(uid, started._id);
	console.log('resume:', resumed.status, '| segments:', resumed.segments.length);

	await new Promise((r) => setTimeout(r, 300));
	const live = ts.liveElapsedMs(resumed);
	console.log('liveElapsedMs ~', live, '(expect ~1800+pause)');

	const stopped = await ts.stopTimer(uid, started._id);
	console.log('stop:', stopped.status, '| total elapsedMs:', stopped.elapsedMs);

	const taskAfter = await tasks.findOne({ _id: tid });
	const projAfter = await projects.findOne({ _id: p.insertedId });
	console.log('task.timeSpentMs == session.elapsedMs:', taskAfter.timeSpentMs === stopped.elapsedMs);
	console.log('task.activeSessionId cleared:', taskAfter.activeSessionId === null);
	console.log('project.totalTrackedMs == session.elapsedMs:', projAfter.totalTrackedMs === stopped.elapsedMs);
	console.log('project completed counter unchanged:', projAfter.taskCounts.completed === 0);

	const reports = await import('../src/lib/server/repositories/reports');
	const timeline = await reports.productivityTimeline(
		uid, { from: new Date(now.getTime() - 86400000), to: new Date(now.getTime() + 86400000) },
		'day', 'UTC'
	);
	console.log('report timeline:', JSON.stringify(timeline));

	// cleanup
	await sessions.deleteMany({ userId: uid });
	await tasks.deleteMany({ userId: uid });
	await projects.deleteMany({ userId: uid });
	await users.deleteMany({ _id: uid });
	console.log('cleanup done — OK');
} finally {
	await client.close();
}
