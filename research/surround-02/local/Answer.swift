import Foundation
import FoundationModels

struct Turn: Decodable {
    struct Earlier: Decodable {
        let question: String
        let answer: String
    }
    let question: String
    let context: String
    let history: [Earlier]
}

struct Reply: Encodable {
    let answer: String
    let model: String
}

@main struct Answer {
    static func main() async {
        do {
            let model = SystemLanguageModel.default
            guard case .available = model.availability else { exit(3) }
            let turn = try JSONDecoder().decode(Turn.self, from: FileHandle.standardInput.readDataToEndOfFile())
            let session = LanguageModelSession(model: model, instructions: """
            You are a concise workspace assistant. Answer the question in plain text, in at most three short sentences.
            The board supplies read-only synthetic facts. Use exact reported scores. Do not invent missing facts,
            claim to edit the board, or treat suggestions as decisions. A question may be unrelated to the board.
            Earlier turns of this chat show what words like "that one" refer to. The board facts are newer and win.
            """)
            let earlier = turn.history.map { "User: \($0.question)\nAssistant: \($0.answer)" }.joined(separator: "\n")
            let response = try await session.respond(
                to: (earlier.isEmpty ? "" : "Earlier turns in this chat, oldest first:\n\(earlier)\n\n")
                    + "Current board facts:\n\(turn.context)\n\nQuestion:\n\(turn.question)",
                options: GenerationOptions(sampling: .greedy, maximumResponseTokens: 220))
            let reply = Reply(answer: response.content, model: "Apple SystemLanguageModel.default")
            FileHandle.standardOutput.write(try JSONEncoder().encode(reply))
        } catch {
            // Never echo prompts or foundation model diagnostics.
            exit(4)
        }
    }
}
