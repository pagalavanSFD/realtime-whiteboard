import { useEffect, useState, useRef } from "react";
import { Stage, Layer, Line } from "react-konva";
import * as Y from "yjs";
import { WebsocketProvider } from "y-websocket";

export default function App() {
  const [lines, setLines] = useState([]);
  const isDrawing = useRef(false);

  // Yjs Shared Document
  const docRef = useRef(new Y.Doc());
  const providerRef = useRef(null);
  const yLinesRef = useRef(null);

  useEffect(() => {
    providerRef.current = new WebsocketProvider(
      "ws://localhost:1234",
      "whiteboard-room-1",
      docRef.current
    );

    // Shared array of lines
    yLinesRef.current = docRef.current.getArray("lines");

    // When other users update lines → update local state
    yLinesRef.current.observe(() => {
      setLines(yLinesRef.current.toArray());
    });

    return () => {
      providerRef.current.destroy();
    };
  }, []);

  const handleMouseDown = (e) => {
    isDrawing.current = true;
    const pos = e.target.getStage().getPointerPosition();

    const newLine = { points: [pos.x, pos.y] };
    yLinesRef.current.push([newLine]);
  };

  const handleMouseMove = (e) => {
    if (!isDrawing.current) return;

    const stage = e.target.getStage();
    const point = stage.getPointerPosition();

    const index = yLinesRef.current.length - 1;
    const line = yLinesRef.current.get(index);

    line.points = line.points.concat([point.x, point.y]);

    // Update Yjs
    yLinesRef.current.delete(index, 1);
    yLinesRef.current.insert(index, [line]);
  };

  const handleMouseUp = () => {
    isDrawing.current = false;
  };

  return (
    <div style={{ height: "100vh", width: "100vw" }}>
      <Stage
        width={window.innerWidth}
        height={window.innerHeight}
        onMouseDown={handleMouseDown}
        onMousemove={handleMouseMove}
        onMouseup={handleMouseUp}
      >
        <Layer>
          {lines.map((line, i) => (
            <Line
              key={i}
              points={line.points}
              stroke="blue"
              strokeWidth={3}
              tension={0.5}
              lineCap="round"
              lineJoin="round"
            />
          ))}
        </Layer>
      </Stage>
    </div>
  );
}
