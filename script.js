(function () {
  "use strict";

  function initSudoku() {
    const gridEl = document.getElementById("grid");
    const msgEl = document.getElementById("msg");
    const statusEl = document.getElementById("status");

    const btnNew = document.getElementById("btn-new");
    const btnReset = document.getElementById("btn-reset");
    const btnClear = document.getElementById("btn-clear");
    const btnCheck = document.getElementById("btn-check");
    const btnSolve = document.getElementById("btn-solve");

    const puzzles = [
      "53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79",
      "..9748...7...........5.3...82.1...4..2.3.9..3...6.15...2.1...........7...3.9..",
      "4.....8.3.3...........7.....2.....6.....8.4......1.....6.3......9.........5...",
      "1.5..2....9..3...1..8..1..7....7..6...2..5...6..8....3..9..5..4...8..2....4..3.1",
      "..3.2.6..9..3.5..1..18.64...81.29..7.......8..67.82...26.95..8..2.3..9..5.1.3..",
    ];

    let givenMask = createMatrix(false);
    let originalGrid = createMatrix(0);
    let seqStartIndex = 0; // set after building candidates
    let seqOffset = 0; // increments on every New click
    let candidateList = [];

    generateGrid();
    buildCandidatesAndStart();
    loadNextPuzzle();

    btnNew.addEventListener("click", loadNextPuzzle);
    btnReset.addEventListener("click", () => setGrid(originalGrid, givenMask));
    btnClear.addEventListener("click", clearUserEntries);
    btnCheck.addEventListener("click", () => {
      const conflicts = updateValidation();
      if (conflicts > 0) {
        setMessage(
          "Conflicts highlighted. Fix duplicates in rows, columns, or boxes."
        );
      } else {
        const anyEmpty = hasEmptyCells();
        setMessage(anyEmpty ? "No conflicts so far!" : "Looks good!");
      }
    });
    btnSolve.addEventListener("click", onSolve);

    function generateGrid() {
      gridEl.innerHTML = "";
      for (let row = 0; row < 9; row++) {
        for (let col = 0; col < 9; col++) {
          const wrapper = document.createElement("div");
          wrapper.className = "cell";
          if (row % 3 === 0) wrapper.classList.add("thick-top");
          if (col % 3 === 0) wrapper.classList.add("thick-left");
          if (row === 8) wrapper.classList.add("thick-bottom");
          if (col === 8) wrapper.classList.add("thick-right");

          const input = document.createElement("input");
          input.type = "text";
          input.inputMode = "numeric";
          input.autocomplete = "off";
          input.maxLength = 1;
          input.className = "sudoku";
          input.dataset.row = String(row);
          input.dataset.col = String(col);

          input.addEventListener("input", onCellInput);
          input.addEventListener("keydown", onCellKeyDown);
          input.addEventListener("focus", () => input.select());

          wrapper.appendChild(input);
          gridEl.appendChild(wrapper);
        }
      }
    }

    function onCellKeyDown(e) {
      const key = e.key;
      if (
        key === "Backspace" ||
        key === "Delete" ||
        key === "Tab" ||
        key === "Enter" ||
        key === "ArrowLeft" ||
        key === "ArrowRight" ||
        key === "ArrowUp" ||
        key === "ArrowDown"
      ) {
        if (key === "Enter") focusNextCell(e.target);
        return;
      }
      if (!/^[1-9]$/.test(key)) {
        if (key.length === 1) e.preventDefault();
      }
    }

    function onCellInput(e) {
      const input = e.target;
      if (input.readOnly) return;

      let v = String(input.value || "");
      v = v.replace(/[^1-9]/g, "");
      if (v.length > 1) v = v.slice(-1);
      input.value = v;

      updateValidation();
      if (v) focusNextCell(input);
    }

    function focusNextCell(input) {
      const row = Number(input.dataset.row);
      const col = Number(input.dataset.col);
      const idx = row * 9 + col;
      const all = gridEl.querySelectorAll("input.sudoku");
      const next = all[idx + 1];
      if (next) next.focus();
    }

    function createMatrix(fill) {
      const arr = new Array(9);
      for (let r = 0; r < 9; r++) {
        arr[r] = new Array(9);
        for (let c = 0; c < 9; c++)
          arr[r][c] = typeof fill === "function" ? fill(r, c) : fill;
      }
      return arr;
    }

    function readGrid() {
      const cells = gridEl.querySelectorAll("input.sudoku");
      const grid = createMatrix(0);
      cells.forEach((input) => {
        const r = Number(input.dataset.row);
        const c = Number(input.dataset.col);
        const v = input.value ? Number(input.value) : 0;
        grid[r][c] = v;
      });
      return grid;
    }

    function setGrid(grid, givenMaskLocal) {
      const cells = gridEl.querySelectorAll("input.sudoku");
      cells.forEach((input) => {
        const r = Number(input.dataset.row);
        const c = Number(input.dataset.col);
        const v = grid[r][c];
        const isGiven = givenMaskLocal
          ? !!givenMaskLocal[r][c]
          : input.readOnly;

        input.value = v ? String(v) : "";
        input.readOnly = !!isGiven;
        input.classList.toggle("invalid", false);
      });
      givenMask = givenMaskLocal
        ? givenMaskLocal.map((row) => row.slice())
        : givenMask;
      updateValidation();
      updateStatus();
      clearMessage();
    }

    function setMessage(text) {
      msgEl.textContent = text || "";
    }
    function clearMessage() {
      setMessage("");
    }

    function updateStatus() {
      const grid = readGrid();
      let filled = 0;
      let empty = 0;
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          if (grid[r][c] > 0) filled++;
          else empty++;
        }
      }
      statusEl.textContent = filled + "/81 filled";
    }

    function puzzleToGrid(str) {
      const grid = createMatrix(0);
      const mask = createMatrix(false);
      for (let i = 0; i < 81; i++) {
        const ch = str[i] || ".";
        const r = Math.floor(i / 9);
        const c = i % 9;
        const v = ch >= "1" && ch <= "9" ? Number(ch) : 0;
        grid[r][c] = v;
        mask[r][c] = v !== 0;
      }
      return { grid, mask };
    }

    function countConflictsInGrid(grid) {
      const mark = new Set();
      for (let r = 0; r < 9; r++) {
        const seen = new Map();
        for (let c = 0; c < 9; c++) {
          const v = grid[r][c];
          if (v === 0) continue;
          const list = seen.get(v) || [];
          list.push([r, c]);
          seen.set(v, list);
        }
        for (const arr of seen.values()) {
          if (arr.length > 1)
            arr.forEach(([rr, cc]) => mark.add(rr + "," + cc));
        }
      }
      for (let c = 0; c < 9; c++) {
        const seen = new Map();
        for (let r = 0; r < 9; r++) {
          const v = grid[r][c];
          if (v === 0) continue;
          const list = seen.get(v) || [];
          list.push([r, c]);
          seen.set(v, list);
        }
        for (const arr of seen.values()) {
          if (arr.length > 1)
            arr.forEach(([rr, cc]) => mark.add(rr + "," + cc));
        }
      }
      for (let br = 0; br < 3; br++) {
        for (let bc = 0; bc < 3; bc++) {
          const seen = new Map();
          for (let r = br * 3; r < br * 3 + 3; r++) {
            for (let c = bc * 3; c < bc * 3 + 3; c++) {
              const v = grid[r][c];
              if (v === 0) continue;
              const list = seen.get(v) || [];
              list.push([r, c]);
              seen.set(v, list);
            }
          }
          for (const arr of seen.values()) {
            if (arr.length > 1)
              arr.forEach(([rr, cc]) => mark.add(rr + "," + cc));
          }
        }
      }
      return mark.size;
    }

    function buildCandidatesAndStart() {
      candidateList = [];
      for (let i = 0; i < puzzles.length; i++) {
        const parsed = puzzleToGrid(puzzles[i]);
        if (
          countConflictsInGrid(parsed.grid) === 0 &&
          hasUniqueSolution(parsed.grid)
        ) {
          candidateList.push(puzzles[i]);
        }
      }
      // Ensure we have at least 5 candidates; generate extra unique boards if needed
      const seen = new Set(candidateList);
      while (candidateList.length < 5) {
        const gen = generateUniquePuzzle(36);
        const asStr = gridToString(gen);
        if (!seen.has(asStr)) {
          candidateList.push(asStr);
          seen.add(asStr);
        }
      }
      seqOffset = 0;
      seqStartIndex =
        candidateList.length > 0
          ? Math.floor(Math.random() * candidateList.length)
          : 0;
    }

    function loadNextPuzzle() {
      const n = candidateList.length;
      if (n > 0) {
        const idx = (seqStartIndex + seqOffset) % n;
        seqOffset++;
        const pick = candidateList[idx];
        const parsed = puzzleToGrid(pick);
        originalGrid = parsed.grid;
        givenMask = parsed.mask;
        setGrid(originalGrid, givenMask);
        setMessage("New puzzle loaded. Have fun!");
        return;
      }
      // If no valid seeds, generate a fresh unique puzzle (mid-level ~36 clues)
      const generated = generateUniquePuzzle(36);
      originalGrid = generated;
      givenMask = computeMaskFromGrid(generated);
      setGrid(originalGrid, givenMask);
      setMessage("Generated a unique solvable puzzle. Have fun!");
    }

    function clearUserEntries() {
      const cells = gridEl.querySelectorAll("input.sudoku");
      cells.forEach((input) => {
        if (!input.readOnly) input.value = "";
        input.classList.toggle("invalid", false);
      });
      updateValidation();
      setMessage("Cleared your entries.");
    }

    function hasEmptyCells() {
      const grid = readGrid();
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) if (grid[r][c] === 0) return true;
      }
      return false;
    }

    function computeMaskFromGrid(grid) {
      const mask = createMatrix(false);
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) mask[r][c] = grid[r][c] !== 0;
      }
      return mask;
    }

    function gridToString(grid) {
      let s = "";
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) s += grid[r][c] ? String(grid[r][c]) : ".";
      }
      return s;
    }

    function getInput(r, c) {
      return gridEl.querySelector(
        'input.sudoku[data-row="' + r + '"][data-col="' + c + '"]'
      );
    }

    function updateValidation() {
      const grid = readGrid();
      const mark = new Set();
      for (let r = 0; r < 9; r++) {
        const seen = new Map();
        for (let c = 0; c < 9; c++) {
          const v = grid[r][c];
          if (v === 0) continue;
          const list = seen.get(v) || [];
          list.push([r, c]);
          seen.set(v, list);
        }
        for (const arr of seen.values()) {
          if (arr.length > 1)
            arr.forEach(([rr, cc]) => mark.add(rr + "," + cc));
        }
      }
      for (let c = 0; c < 9; c++) {
        const seen = new Map();
        for (let r = 0; r < 9; r++) {
          const v = grid[r][c];
          if (v === 0) continue;
          const list = seen.get(v) || [];
          list.push([r, c]);
          seen.set(v, list);
        }
        for (const arr of seen.values()) {
          if (arr.length > 1)
            arr.forEach(([rr, cc]) => mark.add(rr + "," + cc));
        }
      }
      for (let br = 0; br < 3; br++) {
        for (let bc = 0; bc < 3; bc++) {
          const seen = new Map();
          for (let r = br * 3; r < br * 3 + 3; r++) {
            for (let c = bc * 3; c < bc * 3 + 3; c++) {
              const v = grid[r][c];
              if (v === 0) continue;
              const list = seen.get(v) || [];
              list.push([r, c]);
              seen.set(v, list);
            }
          }
          for (const arr of seen.values()) {
            if (arr.length > 1)
              arr.forEach(([rr, cc]) => mark.add(rr + "," + cc));
          }
        }
      }

      const cells = gridEl.querySelectorAll("input.sudoku");
      cells.forEach((input) => input.classList.toggle("invalid", false));
      mark.forEach((key) => {
        const [r, c] = key.split(",").map(Number);
        const el = getInput(r, c);
        if (el && !el.readOnly) el.classList.add("invalid");
      });

      updateStatus();
      return mark.size;
    }

    function onSolve() {
      const conflicts = updateValidation();
      if (conflicts > 0) {
        setMessage("Please resolve conflicts before solving.");
        return;
      }
      const grid = readGrid();
      const solution = cloneMatrix(grid);
      const ok = solveSudoku(solution);
      if (!ok) {
        setMessage("No solution from current state.");
        return;
      }
      setGrid(solution, givenMask);
      setMessage("Solved!");
    }

    function cloneMatrix(m) {
      return m.map((row) => row.slice());
    }

    function findEmpty(grid) {
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) if (grid[r][c] === 0) return [r, c];
      }
      return null;
    }

    function isSafe(grid, row, col, num) {
      for (let i = 0; i < 9; i++) {
        if (grid[row][i] === num) return false;
        if (grid[i][col] === num) return false;
      }
      const br = Math.floor(row / 3) * 3;
      const bc = Math.floor(col / 3) * 3;
      for (let r = br; r < br + 3; r++) {
        for (let c = bc; c < bc + 3; c++) if (grid[r][c] === num) return false;
      }
      return true;
    }

    function solveSudoku(grid) {
      const empty = findEmpty(grid);
      if (!empty) return true;
      const [row, col] = empty;
      for (let num = 1; num <= 9; num++) {
        if (isSafe(grid, row, col, num)) {
          grid[row][col] = num;
          if (solveSudoku(grid)) return true;
          grid[row][col] = 0;
        }
      }
      return false;
    }

    function countSolutions(grid, limit = 2) {
      let count = 0;
      function dfs() {
        if (count >= limit) return;
        const empty = findEmpty(grid);
        if (!empty) {
          count++;
          return;
        }
        const [row, col] = empty;
        for (let num = 1; num <= 9; num++) {
          if (isSafe(grid, row, col, num)) {
            grid[row][col] = num;
            dfs();
            grid[row][col] = 0;
            if (count >= limit) return;
          }
        }
      }
      dfs();
      return count;
    }

    function hasUniqueSolution(grid) {
      const copy = cloneMatrix(grid);
      return countSolutions(copy, 2) === 1;
    }

    // --------- Generator: create unique-solution puzzle ---------
    function generateUniquePuzzle(targetClues = 36) {
      const solution = createRandomSolvedGrid();
      const puzzle = cloneMatrix(solution);
      let filled = 81;
      const positions = [];
      for (let i = 0; i < 81; i++) positions.push(i);
      shuffleInPlace(positions);
      for (const pos of positions) {
        if (filled <= targetClues) break;
        const r = Math.floor(pos / 9);
        const c = pos % 9;
        if (puzzle[r][c] === 0) continue;
        const backup = puzzle[r][c];
        puzzle[r][c] = 0;
        const copy = cloneMatrix(puzzle);
        if (hasUniqueSolution(copy)) {
          filled--;
        } else {
          puzzle[r][c] = backup;
        }
      }
      return puzzle;
    }

    function createRandomSolvedGrid() {
      const grid = createMatrix(0);
      const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      function fill(cellIndex) {
        if (cellIndex === 81) return true;
        const r = Math.floor(cellIndex / 9);
        const c = cellIndex % 9;
        if (grid[r][c] !== 0) return fill(cellIndex + 1);
        const order = digits.slice();
        shuffleInPlace(order);
        for (let i = 0; i < order.length; i++) {
          const n = order[i];
          if (isSafe(grid, r, c, n)) {
            grid[r][c] = n;
            if (fill(cellIndex + 1)) return true;
            grid[r][c] = 0;
          }
        }
        return false;
      }
      fill(0);
      return grid;
    }

    function shuffleInPlace(arr) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = arr[i];
        arr[i] = arr[j];
        arr[j] = t;
      }
      return arr;
    }
  }

  window.initSudoku = initSudoku;
})();
