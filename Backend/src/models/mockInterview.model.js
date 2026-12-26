const mongoose = require("mongoose")

/**
 * One AI mock interview session, built from the questions of an interview report.
 * Design: docs/mock-interview/implementation.md
 *
 * The current question is always `pendingFollowUp` if set, otherwise
 * `questions[currentIndex].question`; see getCurrentQuestion() below.
 */

const sessionQuestionSchema = new mongoose.Schema({
    type : {
        type : String,
        enum : ["technical", "behavioral"],
        required : true
    },
    question : { type : String, required : true },
    intention : { type : String, default : "" },
    modelAnswer : { type : String, default : "" }
},{
    _id : false
})

const scoresSchema = new mongoose.Schema({
    clarity : { type : Number, min : 0, max : 10, required : true },
    correctness : { type : Number, min : 0, max : 10, required : true },
    structure : { type : Number, min : 0, max : 10, required : true }
},{
    _id : false
})

const turnSchema = new mongoose.Schema({
    questionIndex : { type : Number, required : true },
    kind : {
        type : String,
        enum : ["main", "follow_up"],
        required : true
    },
    question : { type : String, required : true },
    answer : { type : String, default : "" },
    skipped : { type : Boolean, default : false },
    scores : { type : scoresSchema, required : true },
    // mean of the three scores, 0–10, one decimal
    score : { type : Number, min : 0, max : 10, required : true },
    feedback : { type : String, default : "" },
    missedPoints : [String]
},{
    _id : false,
    timestamps : { createdAt : true, updatedAt : false }
})

const summarySchema = new mongoose.Schema({
    // computed by the server from the turn scores (0–100), never chosen by the AI
    overallScore : { type : Number, min : 0, max : 100, required : true },
    verdict : { type : String, default : "" },
    strengths : [String],
    improvements : [String]
},{
    _id : false
})

const mockInterviewSchema = new mongoose.Schema({
    user : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "users",
        required : true
    },
    report : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "InterviewReport",
        required : true
    },
    title : { type : String, default : "" },
    status : {
        type : String,
        enum : ["in_progress", "completed"],
        default : "in_progress"
    },
    questions : {
        type : [sessionQuestionSchema],
        validate : [(list) => list.length > 0, "A mock interview needs at least one question"]
    },
    currentIndex : { type : Number, default : 0 },
    pendingFollowUp : { type : String, default : null },
    turns : [turnSchema],
    summary : { type : summarySchema, default : null }
},{
    timestamps : true,
    // two answer requests racing on the same session => the second save fails with a
    // VersionError (sent to the client as 409) instead of writing a duplicate turn
    optimisticConcurrency : true
})

mockInterviewSchema.index({ user : 1, report : 1, createdAt : -1 })

/**
 * @returns {{index:number, kind:"main"|"follow_up", type:string, text:string} | null}
 */
mockInterviewSchema.methods.getCurrentQuestion = function () {
    // questions can be left out by a select() (e.g. the session list)
    if (this.status === "completed" || !this.questions) return null
    const main = this.questions[this.currentIndex]
    if (!main) return null
    if (this.pendingFollowUp) {
        return { index : this.currentIndex, kind : "follow_up", type : main.type, text : this.pendingFollowUp }
    }
    return { index : this.currentIndex, kind : "main", type : main.type, text : main.question }
}

// adds the computed currentQuestion to every JSON response, so the client never has to
// repeat the server's logic for working it out
mockInterviewSchema.set("toJSON", {
    transform : (doc, ret) => {
        ret.currentQuestion = doc.getCurrentQuestion()
        delete ret.__v
        return ret
    }
})

const mockInterviewModel = mongoose.model("MockInterview", mockInterviewSchema)

module.exports = mockInterviewModel
