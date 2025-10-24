import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import Select from "react-select";
import ForceGraph2D from "react-force-graph-2d";
import "./App.css"; // import CSS file


export default function ReligionDistanceApp() {
  const [labels, setLabels] = useState([]);
  const [selected, setSelected] = useState([]);
  const [matrix, setMatrix] = useState(null);
  const [loading, setLoading] = useState(false);
  const fgRef = useRef();
  const [descriptions, setDescriptions] = useState({});
  const [loadingDescriptions, setLoadingDescriptions] = useState(false);

  const fetchDescriptions = async () => {
    if (selected.length === 0) return;
    setLoadingDescriptions(true);
    try {
      const res = await axios.post(
        "http://127.0.0.1:8000/religion-descriptions",
        {
          religions: selected.map((s) => s.value),
        }
      );
      setDescriptions(res.data);
    } catch (err) {
      console.error("Error fetching descriptions", err);
    } finally {
      setLoadingDescriptions(false);
    }
  };

  // Load available religions
  useEffect(() => {
    axios.get("http://127.0.0.1:8000/labels").then((res) => {
      setLabels(res.data.map((label) => ({ value: label, label })));
    });
  }, []);

  const handleSubmit = async () => {
    if (selected.length === 0) return;
    await fetchDescriptions();
    setLoading(true);
    try {
      const res = await axios.post("http://127.0.0.1:8000/distance-matrix", {
        religions: selected.map((s) => s.value),
        strict: false,
      });
      setMatrix(res.data);
    } catch (err) {
      console.error("Error fetching distance matrix", err);
    } finally {
      setLoading(false);
    }
  };

  const buildGraph = () => {
    if (!matrix) return { nodes: [], links: [] };
    const nodes = matrix.labels.map((lbl) => ({ id: lbl, name: lbl }));
    const links = [];
    for (let i = 0; i < matrix.labels.length; i++) {
      for (let j = i + 1; j < matrix.labels.length; j++) {
        links.push({
          source: matrix.labels[i],
          target: matrix.labels[j],
          value: matrix.matrix[i][j],
        });
      }
    }
    return { nodes, links };
  };

  const graphData = buildGraph();

  return (
    <div className="app-container">
      <div className="card">
        <h1 className="title">Religion Distance Explorer</h1>

        {/* Dropdown + Button */}
        <div className="controls">
          <div className="dropdown">
            <Select
              isMulti
              options={labels}
              value={selected}
              onChange={(val) => {
                if (val.length <= 10) setSelected(val);
              }}
              placeholder="Select up to 10 religions..."
              className="react-select"
            />
          </div>
          <button
            onClick={handleSubmit}
            disabled={loading || selected.length === 0}
            className="submit-btn"
          >
            {loading ? "Loading..." : "Get Matrix"}
          </button>
        </div>
        {/* GPT-5 Descriptions */}
        {loadingDescriptions && <p>Loading descriptions...</p>}

        {Object.keys(descriptions).length > 0 && (
          <div className="descriptions">
            {Object.entries(descriptions).map(([religion, dims]) => (
              <div key={religion} className="religion-description">
                <h3>{religion}</h3>
                <ul>
                  {Object.entries(dims).map(([dimension, text]) => (
                    <li key={dimension}>
                      <strong>{dimension}:</strong> {text}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        {/* Distance Matrix */}
        {matrix && (
          <div className="results">
            <div>
              <h2 className="subtitle">Distance Matrix</h2>
              <div className="table-container">
                <table className="distance-table">
                  <thead>
                    <tr>
                      <th>-</th>
                      {matrix.labels.map((lbl) => (
                        <th key={lbl}>{lbl}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {matrix.labels.map((rowLbl, i) => (
                      <tr key={rowLbl}>
                        <td className="row-label">{rowLbl}</td>
                        {matrix.matrix[i].map((val, j) => (
                          <td key={j}>{(val * 100).toFixed(2)}%</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Network Graph */}
            <div>
              <h2 className="subtitle">Distance Visualization</h2>
              <div className="graph-container">
                <ForceGraph2D
                  ref={fgRef}
                  graphData={graphData}
                  linkDirectionalParticles={0} // stop animation
                  linkDirectionalParticleSpeed={0}
                  linkCurvature={0}
                  nodeAutoColorBy="id"
                  nodeLabel={null}
                  nodeCanvasObject={(node, ctx, globalScale) => {
                    const label = node.name;
                    const fontSize = 16 / globalScale;
                    ctx.font = `${fontSize}px Sans-Serif`;
                    ctx.textAlign = "center";
                    ctx.textBaseline = "middle";
                    ctx.fillStyle = "black";
                    ctx.fillText(label, node.x, node.y);
                  }}
                  d3ForceLink={(linkForce) => {
                    const allVals = matrix.matrix.flat();
                    const maxVal = Math.max(...allVals);
                    const minVal = Math.min(...allVals);
                    linkForce.distance((link) => {
                      return 50 + ((link.value - minVal) / (maxVal - minVal)) * 150;
                    });
                  }}
                  linkLabel={(link) =>
                    `${link.source.id} ↔ ${link.target.id}: ${(link.value * 100).toFixed(2)}%`
                  }
                  linkWidth={(link) => 3 - link.value * 2}
                  linkColor={(link) =>
                    link.value < 0.3
                      ? "#77F278"
                      : link.value < 0.6
                      ? "#F2B277"
                      : "#F27777"
                  }
                  onNodeClick={(node) => {
                    const distance = 100;
                    const distRatio = 1 + distance / Math.hypot(node.x, node.y, node.z || 0);
                    fgRef.current.centerAt(node.x, node.y, 1000);
                    fgRef.current.zoom(distRatio, 1000);
                  }}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
