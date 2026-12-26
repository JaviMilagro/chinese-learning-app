// Hanzi Writer on lib/strokes, for one character in one box: traced over its
// outline, or written from memory (docs/writing.md §2). HanziWriterBox draws it.

import HanziWriter from "hanzi-writer";
import { useEffect, useRef, useState } from "react";
import { load, type StrokeData } from "../lib/strokes";
import { colors } from "../lib/theme";
import { followOneFinger } from "./oneFinger";

// Misses on one stroke before it flashes, when tracing (docs/writing.md §2).
const HINT_AFTER_MISSES = 2;
// The box before it has been measured.
const DEFAULT_SIZE = 288;
// The margin round the character, as a part of the box.
const PADDING = 0.075;

export type WriterMode = "trace" | "recall";

export interface WriterEvents {
  // `stroke` counts from 0.
  onCorrect?: (stroke: number) => void;
  // `hinted`: this miss is the one from which the stroke is flashed.
  onMistake?: (stroke: number, hinted: boolean) => void;
  onComplete?: () => void;
}

type Loaded = { char: string; data: StrokeData | null };

const dimensions = (element: HTMLElement) => {
  const size = element.clientWidth || DEFAULT_SIZE;
  return { width: size, height: size, padding: size * PADDING };
};

// Hanzi Writer listens on `document` for the end of a stroke, with no way to
// stop. It is not let: what it would have called there is called from here,
// for as long as the box is, and only for the pointer that draws.
function createWriter(
  element: HTMLElement,
  char: string,
  options: Parameters<typeof HanziWriter.create>[2],
) {
  let end: () => void = () => undefined;
  document.addEventListener = (
    type: string,
    listener: EventListenerOrEventListenerObject,
  ) => {
    // The same is asked for "touchend", which oneFinger sees to.
    if (type === "mouseup") end = listener as () => void;
  };
  let writer: HanziWriter;
  try {
    writer = HanziWriter.create(element, char, options);
  } finally {
    // The own property goes, and the browser's method is there again.
    delete (document as { addEventListener?: unknown }).addEventListener;
  }
  const drawing = element.querySelector("svg");
  if (!drawing) throw new Error("Hanzi Writer drew nothing");
  document.addEventListener("mouseup", end);
  const unfollow = followOneFinger(element, drawing, {
    end,
    drop: () => {
      // A stroke of one point is taken away and not checked, as a tap is.
      writer._quiz?._userStroke?.points.splice(1);
      end();
    },
  });
  const destroy = () => {
    // Hiding the character cancels an animation, which would go on asking
    // for frames. A pause would not.
    void writer.hideCharacter({ duration: 0 });
    document.removeEventListener("mouseup", end);
    unfollow();
    element.replaceChildren();
  };
  return { writer, destroy };
}

export function useHanziWriter(
  char: string,
  { mode, ...events }: { mode: WriterMode } & WriterEvents,
) {
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const [loaded, setLoaded] = useState<Loaded>();
  // What another character left is not this one's.
  const data = loaded?.char === char ? loaded.data : undefined;
  const latest = useRef(events);
  useEffect(() => {
    latest.current = events;
  });
  const commands = useRef<{
    animate: () => void;
    restart: () => void;
    reveal: () => void;
  }>(null);

  useEffect(() => {
    let late = false;
    const keep = (data: StrokeData | null) => {
      if (!late) setLoaded({ char, data });
    };
    load(char).then(keep, () => {
      keep(null);
    });
    return () => {
      late = true;
    };
  }, [char]);

  useEffect(() => {
    if (!element || !data) return;
    const trace = mode === "trace";
    const { writer, destroy } = createWriter(element, char, {
      ...dimensions(element),
      charDataLoader: () => data,
      showCharacter: false,
      showOutline: trace,
      strokeColor: colors.danger,
      outlineColor: colors.outline,
      drawingColor: colors.text,
      highlightColor: colors.guide,
      drawingWidth: 18,
      strokeAnimationSpeed: 1.2,
      delayBetweenStrokes: 180,
    });
    const quiz = () => {
      void writer.quiz({
        showHintAfterMisses: trace ? HINT_AFTER_MISSES : false,
        onCorrectStroke: ({ strokeNum }) => {
          latest.current.onCorrect?.(strokeNum);
        },
        onMistake: ({ strokeNum, mistakesOnStroke }) => {
          latest.current.onMistake?.(
            strokeNum,
            trace && mistakesOnStroke === HINT_AFTER_MISSES,
          );
        },
        onComplete: () => {
          latest.current.onComplete?.();
        },
      });
    };
    commands.current = {
      animate: () => {
        void writer.animateCharacter({
          // Cancelled: a restart or a reveal got there first.
          onComplete: ({ canceled }) => {
            if (!canceled) quiz();
          },
        });
      },
      restart: quiz,
      reveal: () => {
        writer.cancelQuiz();
        void writer.showCharacter();
      },
    };
    quiz();
    const resized = new ResizeObserver(() => {
      writer.updateDimensions(dimensions(element));
    });
    resized.observe(element);
    return () => {
      resized.disconnect();
      commands.current = null;
      destroy();
    };
  }, [element, data, char, mode]);

  return {
    // For HanziWriterBox.
    target: setElement,
    state:
      data === undefined
        ? ("loading" as const)
        : data
          ? ("ready" as const)
          : ("failed" as const),
    // The outlines of the strokes, in order, once they are loaded.
    strokes: data?.strokes,
    // Shows the stroke order, then starts the character again.
    animate: () => commands.current?.animate(),
    // Clears the box. What the screen counted stays with the screen.
    restart: () => commands.current?.restart(),
    // Shows the whole character and takes no more strokes.
    reveal: () => commands.current?.reveal(),
  };
}
