# Local model check on bruh

Apple SystemLanguageModel.default, 29 December 2026. The first three messages share one chat. The next four and the ten independent questions each start fresh. See [exact inputs](questions.txt). Topic means the reply or controls actually used the subject. A relevant clarification counts as sensible. Repeating the question does not. The table scores the visible app, including local clarification prompts.

| # | Subject | Instrument | Topic | Sensible | Observation |
|---|---|---|---|---|---|
|1|Concert venues|None|Yes|No|Acknowledged the concert without asking for the venues.|
|2|Train over price|Compare|Yes|Yes|Three unnamed options. Weights 4 and 2 are assumed.|
|3|Departure|Time|Yes|Yes|Asks for deadline and duration. Whole days only.|
|4|Zurich or Basel|Compare|Yes|Yes|Both options present. Personal ties are an assumption.|
|5|Approval queue|Process|Yes|Yes|Identified the approval step. Rates are assumed.|
|6|Project contacts|Relations|Yes|Yes|Asked who is involved. No unsupported links.|
|7|French capital|None|Yes|Yes|Paris.|
|8|Subaru or EV|Compare|Yes|Yes|Kept the two vehicles and asked about total cost.|
|9|Sleep, coffee and running|Process|Yes|No|A workflow cannot establish correlation.|
|10|Pizza by seven|Time|Yes|No|Calendar days cannot represent a two-hour rise.|
|11|Lena's grandson|None|Yes|No|Incorrectly classified a cousin's descendant as the user's descendant.|
|12|Bedroom layout|Space|Yes|Yes|Used the room dimensions and asked about clearance. Object sizes remain assumed.|
|13|Pottery delays|Process|Yes|No|Blamed shipping without timing evidence.|
|14|Standing desk|Evidence|Yes|Yes|No sources supplied or fabricated.|
|15|Seedling trays|None|No|No|Echoed the question without using the dimensions.|
|16|Freelance savings|Uncertainty|Yes|Yes|Asked for current balance and horizon. The range is not a savings forecast.|
|17|32 to 36 teeth|Mechanism|Yes|No|Both sizes available but the reply restated the question.|

The browser also preserved Maya, Ravi and Jo in a named list and used 2027-04-06 in a backward schedule. An injected invalid response with an accept field produced an error after one call and no decision. These last rejection checks used a test double. The 17 conversational checks used the live on-device model. No model output was accepted as a decision.
