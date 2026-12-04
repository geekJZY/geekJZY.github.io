// Content of the page. Every video entry is {src, title, caption}; an entry without src renders a placeholder.
// Paths are relative to index.html.
// Keep the text short: one line per example, facts as a few words each.

const PAGE = {
  // 1. Real robot (Stretch): one task in view; per task two successful runs and one failure (../make_real_clips.sh).
  //    Each run has three videos, <src>_ext.mp4 / _head.mp4 / _grip.mp4, played together under one controller, 8x.
  //    All text sits under the videos as labelled lines: the task's lines first, then the run's.
  realRobot: [
    { tab: "Swap cubes",
      lines: [["Instruction", "&ldquo;Use only the three number cards in front of you to place cubes. In the minimum number of steps, exchange the position of the two cubes.&rdquo;"]],
      runs: [
        { label: "Success 1", src: "videos/real_robot/swap_s1",
          lines: [["Configuration", "A yellow cube and a green cube, both tilted. Other random objects are kept on the table as distractors and clutter."]] },
        { label: "Success 2", src: "videos/real_robot/swap_s2",
          lines: [["Configuration", "A Rubik&rsquo;s cube and a red cube. Other random objects are kept on the table as distractors and clutter."]] },
        { label: "Failure", fail: true, src: "videos/real_robot/swap_f",
          lines: [["Configuration", "A yellow cube and a green cube. Other random objects are kept on the table as distractors and clutter."], ["Failure", "The agent aborted the last transfer, so only one cube reached its card."]] },
      ] },
    { tab: "Stack cubes",
      lines: [["Instruction", "&ldquo;Stack the three cubes on the table in front of you into one tower: put one cube on top of another, then the third cube on top of those two.&rdquo;"]],
      runs: [
        { label: "Success 1", src: "videos/real_robot/stack_s1",
          lines: [["Configuration", "Three cubes spread apart. Other random objects are kept on the table as distractors and clutter."], ["Grasp", "Top grasp with the fingers closing left to right."]] },
        { label: "Success 2", src: "videos/real_robot/stack_s2",
          lines: [["Configuration", "Three cubes side by side in a row. Other random objects are kept on the table as distractors and clutter."], ["Grasp", "Top grasp with the fingers closing front to back."]] },
        { label: "Failure", fail: true, src: "videos/real_robot/stack_f",
          lines: [["Configuration", "Three cubes close together. Other random objects are kept on the table as distractors and clutter."], ["Grasp", "Top grasp."], ["Failure", "A held cube was judged &ldquo;not held&rdquo; and was dropped on the retry; nothing was stacked."]] },
      ] },
    { tab: "Throw into the bin",
      lines: [],
      runs: [
        { label: "Success 1", src: "videos/real_robot/bin_s1",
          lines: [["Instruction", "&ldquo;Throw the 1 metal can (a beverage can / coke can) placed on table, in the black dustbin which is on the ground.&rdquo;"],
                  ["Configuration", "A metal can and a bottle in the scene, along with other random objects kept on the table as distractors and clutter."]] },
        { label: "Success 2", src: "videos/real_robot/bin_s2",
          lines: [["Instruction", "&ldquo;Throw only the empty bottle placed on table, in the black dustbin which is on the ground.&rdquo;"],
                  ["Configuration", "Two bottles, one empty and one full. Other random objects are kept on the table as distractors and clutter."]] },
        { label: "Failure", fail: true, src: "videos/real_robot/bin_f",
          lines: [["Instruction", "&ldquo;Throw the 1 white cardboard carton (a white beverage carton / white drink box) placed on table, in the black dustbin which is on the ground.&rdquo;"],
                  ["Configuration", "One white carton. Other random objects are kept on the table as distractors and clutter."], ["Failure", "SAM3 segmentation failed for &ldquo;white carton&rdquo;, &ldquo;white box&rdquo; and &ldquo;carton&rdquo;."]] },
      ] },
  ],

  // 2. Real-robot cross-embodiment collaboration: one take, 4x.
  realCollab: {
    video: { src: "videos/real_collab/handover.mp4", caption: "Single take" },
    text: "The Stretch picks the orange from the table and drops it into the bag held open by the humanoid.",
  },

  // 3. Simulation: per task one Official test scene and one Shift scene (build/make_sim_clips.py).
  //    A success where one was recorded (the more eventful one), otherwise the highest-progress episode.
  simTasks: [
    { name: "Put bottles", instruction: "Throw all bottles into the dustbin, handing over between arms when needed.",
      poster: "videos/sim_tasks/put_bottles_official0.jpg",
      official: { title: "Official scene 0", src: "videos/sim_tasks/put_bottles_official0.mp4", caption: "Success at 26.2 s &middot; two handovers" },
      custom: { title: "Shift scene 312", src: "videos/sim_tasks/put_bottles_custom312.mp4", caption: "Success at 23.5 s &middot; two handovers" } },
    { name: "Insert tubes", instruction: "Insert the three tubes into the rack.",
      poster: "videos/sim_tasks/insert_tubes_official30.jpg",
      official: { title: "Official scene 30", src: "videos/sim_tasks/insert_tubes_official30.mp4", caption: "Success at 15.8 s" },
      custom: { title: "Shift scene 300", src: "videos/sim_tasks/insert_tubes_custom300.mp4", caption: "Success at 16.0 s" } },
    { name: "Swap blocks", instruction: "Swap the two blocks via the empty mat; press the button after each move.",
      poster: "videos/sim_tasks/swap_blocks_official0.jpg",
      official: { title: "Official scene 0", src: "videos/sim_tasks/swap_blocks_official0.mp4", caption: "Success at 18.2 s" },
      custom: { title: "Shift scene 301", src: "videos/sim_tasks/swap_blocks_custom301.mp4", caption: "Success at 18.9 s" } },
    { name: "Press by number", instruction: "Press each button as many times as its card shows; confirm with blue.",
      poster: "videos/sim_tasks/press_by_number_official6.jpg",
      official: { title: "Official scene 6", src: "videos/sim_tasks/press_by_number_official6.mp4", caption: "Success at 16.8 s &middot; the agent finishes the presses" },
      custom: { title: "Shift scene 301", src: "videos/sim_tasks/press_by_number_custom301.mp4", caption: "Success at 16.6 s &middot; 8 and 7 presses" } },
    { name: "Stack blocks", instruction: "Stack the three blocks into one tower.",
      poster: "videos/sim_tasks/stack_blocks_official0.jpg",
      official: { title: "Official scene 0", src: "videos/sim_tasks/stack_blocks_official0.mp4", caption: "Success at 8.9 s" },
      custom: { title: "Shift scene 301", src: "videos/sim_tasks/stack_blocks_custom301.mp4", caption: "Success at 8.6 s" } },
    { name: "Fasten screws", instruction: "Seat each nut on the bolt of the same color.",
      poster: "videos/sim_tasks/fasten_screws_official10.jpg",
      official: { title: "Official scene 10", src: "videos/sim_tasks/fasten_screws_official10.mp4", caption: "Success at 50.2 s &middot; right arm retries a failed nut" },
      custom: { title: "Shift scene 300", src: "videos/sim_tasks/fasten_screws_custom300.mp4", caption: "Success at 47.0 s" } },
    { name: "Store tools", instruction: "Put the four tools into the toolbox.",
      poster: "videos/sim_tasks/store_tools_custom301.jpg",
      official: { title: "Official scene 18", src: "videos/sim_tasks/store_tools_official18.mp4", caption: "No recorded success &middot; progress 50%" },
      custom: { title: "Shift scene 301", src: "videos/sim_tasks/store_tools_custom301.mp4", caption: "No recorded success &middot; progress 75%" } },
  ],

  // 4. Cross-embodiment in simulation: the transferred programs on the Unitree G1 (Isaac Lab) and the Stretch (Isaac Sim),
  //    one robot and task at a time, same carousel as section 3 (build/make_cross_emb_clips.py). Successes only;
  //    where a robot has no Official success, a success on a RoboDojo-Shift scene.
  crossEmb: [
    { name: "Stretch &middot; Swap blocks", instruction: "Swap the two blocks via the empty mat; press the button after each move.",
      poster: "videos/cross_emb/stretch_swap_blocks_official1.jpg",
      videos: [{ title: "Stretch (Isaac Sim) &middot; Official scene 1", src: "videos/cross_emb/stretch_swap_blocks_official1.mp4", caption: "Success at 73.4 s" }] },
    { name: "Stretch &middot; Insert tubes", instruction: "Insert the three tubes into the rack.",
      poster: "videos/cross_emb/stretch_insert_tubes_shift365.jpg",
      videos: [{ title: "Stretch (Isaac Sim) &middot; Shift scene 365", src: "videos/cross_emb/stretch_insert_tubes_shift365.mp4", caption: "Success at 82.3 s" }] },
    { name: "Stretch &middot; Put bottles", instruction: "Throw all bottles into the dustbin.",
      poster: "videos/cross_emb/stretch_put_bottles_official1.jpg",
      videos: [{ title: "Stretch (Isaac Sim) &middot; Official scene 1", src: "videos/cross_emb/stretch_put_bottles_official1.mp4", caption: "Success at 87.6 s" }] },
    { name: "G1 &middot; Swap blocks", instruction: "Swap the two blocks via the empty mat; press the button after each move.",
      poster: "videos/cross_emb/g1_swap_blocks_official0.jpg",
      videos: [{ title: "Unitree G1 (Isaac Lab) &middot; Official scene 0", src: "videos/cross_emb/g1_swap_blocks_official0.mp4", caption: "Success at 123.0 s" }] },  ],

  // 5. Challenger examples: one explainer video each. line = one sentence; facts = a few words each.
  challenger: [
    {
      tab: "Packed tubes",
      title: "Insert tubes: tubes packed together",
      line: "Tubes lie 1 mm apart. Fix: push one out of the row, then grasp.",
      video: { src: "videos/challenger/packed_tubes.mp4" },
      facts: [["Before", "gives up at 1.7 s"], ["After", "success at 18.9 s"]],
    },
    {
      tab: "Rectangular cells",
      title: "Insert tubes: rectangular rack cells",
      line: "The rack has rectangular cells. Fix: aim at the largest circle in each cell.",
      video: { src: "videos/challenger/rect_cells.mp4" },
      facts: [["Before", "gives up at 1.7 s"], ["After", "success at 15.9 s"]],
    },
    {
      tab: "Hollow block",
      title: "Stack blocks: a hollow block",
      line: "One block is hollow. Fix: measure it on its rim.",
      video: { src: "videos/challenger/hollow_block.mp4" },
      facts: [["Before", "gives up before moving"], ["After", "success at 14.6 s"]],
    },
    {
      tab: "Bin on the right",
      title: "Put bottles: the bin moved to the right",
      line: "The bin is on the right. Fix: the right arm throws; the left arm hands over to it.",
      video: { src: "videos/challenger/bin_on_right.mp4" },
      facts: [["Before", "gives up at 3.4 s"], ["After", "success at 24.7 s"]],
    },
  ],

  // 6. Execution Loop examples: one explainer video each.
  execLoop: [
    {
      tab: "Swap blocks: dropped block",
      title: "Swap blocks, Official scene 4",
      line: "A block slips and falls; the agent finds it and puts it on its mat.",
      video: { src: "videos/exec_loop/swap_blocks_official4_slip.mp4" },
      facts: [["Program alone", "fails"], ["With the loop", "success at 26.0 s"]],
    },
    {
      tab: "Press by number",
      title: "Press by number, Official scene 6",
      line: "The program stops after one press; the agent presses the other five.",
      video: { src: "videos/exec_loop/press_by_number_official6.mp4" },
      facts: [["Program alone", "stops at 3.9 s"], ["With the loop", "success at 16.8 s"], ["Library", "final PORT"]],
    },
    {
      tab: "Put bottles",
      title: "Put bottles, Official scene 31",
      line: "The program gives up on the last bottle; the agent finds a side grasp.",
      video: { src: "videos/exec_loop/put_bottles_official31.mp4" },
      facts: [["Program alone", "stops at 15.2 s"], ["With the loop", "success at 23.8 s"], ["Library", "without challenger"]],
    },
  ],
};
