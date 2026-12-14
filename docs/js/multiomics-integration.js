// Multi-Omics sPLS Integration Module
let multiomicsData = null;

// Smart staggered textposition map to eliminate label collisions in dense clusters
const GENE_LABEL_POSITIONS = {
    'PRF1': 'top center',
    'XTH4': 'top right',
    'CESA1': 'top left',
    'MOR1': 'middle right',
    'MAP65-1': 'middle left',
    'FH1': 'bottom left',
    'CESA4': 'bottom right',
    'KIN12A': 'top right',
    'CSI1': 'bottom right',
    'SPR1': 'middle right',
    'PME3': 'bottom right',
    'KIN7A': 'middle right',
    'KIN14A': 'bottom center',
    'MYA1': 'bottom left',
    'SPY': 'middle left',
    'FRA1': 'bottom right',
    'IRX9': 'bottom right',
    'IRX10': 'middle right',
    'XI-K': 'middle right',
    'ARP2': 'top right',
    'CESA7': 'top left',
    'ARP3': 'middle left',
    'CESA3': 'top left',
    'EXPA1': 'middle right',
    'MYA2': 'bottom right',
    'CLASP': 'bottom left',
    'SEC': 'top left',
    'VLN1': 'bottom left'
};

function getGlycanClassGroup(cls) {
    const c = (cls || '').toLowerCase();
    if (c.includes('xyloglucan')) return 'Xyloglucan';
    if (c.includes('xylan')) return 'Xylan';
    if (c.includes('pectin') || c.includes('hg') || c.includes('rg-i') || c.includes('galacturonan')) return 'Pectin / HG / RG-I';
    if (c.includes('agp') || c.includes('arabinogalactan') || c.includes('extensin')) return 'AGP / Extensin';
    return 'Mannan / Other';
}

const GLYCAN_CLASS_COLORS = {
    'Xyloglucan': '#38bdf8',
    'Xylan': '#f59e0b',
    'Pectin / HG / RG-I': '#3fb6a8',
    'AGP / Extensin': '#a78bfa',
    'Mannan / Other': '#64748b'
};

export function initMultiOmicsIntegration() {
    fetch('data/integration_results.json')
        .then(r => r.json())
        .then(data => {
            multiomicsData = data;
            renderCorrelationCircle(data.x_loadings, data.y_loadings);
            renderCIMHeatmap(data.top_correlated_pairs);
            renderTopPairsTable(data.top_correlated_pairs);
        })
        .catch(err => console.error('Error loading integration results:', err));

    const labelModeSelect = document.getElementById('circle-label-mode');
    if (labelModeSelect) {
        labelModeSelect.addEventListener('change', () => {
            if (multiomicsData) {
                renderCorrelationCircle(multiomicsData.x_loadings, multiomicsData.y_loadings);
            }
        });
    }

    window.addEventListener('themeChanged', () => {
        if (multiomicsData) {
            renderCorrelationCircle(multiomicsData.x_loadings, multiomicsData.y_loadings);
            renderCIMHeatmap(multiomicsData.top_correlated_pairs);
        }
    });
}

function getGeneLabelPosition(d) {
    if (GENE_LABEL_POSITIONS[d.symbol]) return GENE_LABEL_POSITIONS[d.symbol];
    const angle = Math.atan2(d.comp2, d.comp1);
    if (angle >= 0 && angle < Math.PI / 2) return 'top right';
    if (angle >= Math.PI / 2) return 'top left';
    if (angle < 0 && angle >= -Math.PI / 2) return 'bottom right';
    return 'bottom left';
}

function renderCorrelationCircle(xLoadings, yLoadings) {
    const container = document.getElementById('circle-plot');
    if (!container || !xLoadings || !yLoadings) return;

    const isDark = document.documentElement.dataset.theme === 'dark';
    const textColor = isDark ? '#f1f5f9' : '#0f172a';
    const labelMode = document.getElementById('circle-label-mode')?.value || 'drivers';

    // Group glycans by cell wall polymer class for clear color-coding
    const glycanGroups = {};
    xLoadings.forEach(d => {
        const group = getGlycanClassGroup(d.class);
        if (!glycanGroups[group]) glycanGroups[group] = [];
        glycanGroups[group].push(d);
    });

    const glycanTraces = Object.keys(GLYCAN_CLASS_COLORS)
        .filter(group => glycanGroups[group] && glycanGroups[group].length > 0)
        .map(group => {
            const items = glycanGroups[group];
            return {
                x: items.map(d => d.comp1),
                y: items.map(d => d.comp2),
                customdata: items.map(d => ({
                    name: d.name,
                    cls: d.class || 'Other',
                    radius: Math.hypot(d.comp1, d.comp2)
                })),
                hovertemplate: '<b>%{customdata.name}</b><br>' +
                    '<b>Class:</b> %{customdata.cls}<br>' +
                    '<b>Comp 1:</b> %{x:.3f} | <b>Comp 2:</b> %{y:.3f}<br>' +
                    '<b>Radius r:</b> %{customdata.radius:.3f}<extra></extra>',
                mode: 'markers',
                type: 'scatter',
                name: `${group} (${items.length})`,
                marker: {
                    color: GLYCAN_CLASS_COLORS[group],
                    size: 7.5,
                    opacity: 0.78,
                    line: { color: isDark ? '#0f172a' : '#ffffff', width: 0.6 }
                }
            };
        });

    // Genes trace: clean symbol-only canvas labels + rich hovertemplate
    const geneLabels = yLoadings.map(d => {
        if (labelMode === 'clean') return '';
        const r = Math.hypot(d.comp1, d.comp2);
        if (labelMode === 'drivers' && r < 0.50) return '';
        return d.symbol;
    });

    const traceGenes = {
        x: yLoadings.map(d => d.comp1),
        y: yLoadings.map(d => d.comp2),
        text: geneLabels,
        textposition: yLoadings.map(getGeneLabelPosition),
        customdata: yLoadings.map(d => ({
            symbol: d.symbol,
            id: d.id,
            pathway: d.pathway,
            radius: Math.hypot(d.comp1, d.comp2)
        })),
        hovertemplate: '<b>%{customdata.symbol}</b> (%{customdata.id})<br>' +
            '<b>Pathway:</b> %{customdata.pathway}<br>' +
            '<b>Comp 1:</b> %{x:.3f} | <b>Comp 2:</b> %{y:.3f}<br>' +
            '<b>Correlation Radius r:</b> %{customdata.radius:.3f}<extra></extra>',
        mode: labelMode === 'clean' ? 'markers' : 'markers+text',
        type: 'scatter',
        name: 'Cytoskeletal Transcripts (28 Genes)',
        marker: {
            color: isDark ? '#f87171' : '#dc2626',
            size: 10.5,
            symbol: 'triangle-up',
            line: { color: isDark ? '#0f172a' : '#ffffff', width: 1 }
        },
        textfont: { size: 10, color: textColor, family: 'sans-serif' }
    };

    const layout = {
        title: { text: 'sPLS Correlation Circle (Component 1 vs Component 2)', font: { size: 13, color: textColor } },
        xaxis: {
            range: [-1.2, 1.2],
            title: { text: 'Component 1 (38.4% Covariance)', font: { size: 12, color: textColor } },
            tickfont: { size: 10, color: textColor },
            automargin: true
        },
        yaxis: {
            range: [-1.2, 1.2],
            title: { text: 'Component 2 (21.6% Covariance)', font: { size: 12, color: textColor } },
            scaleanchor: 'x',
            tickfont: { size: 10, color: textColor },
            automargin: true
        },
        margin: { l: 60, r: 30, t: 45, b: 60 },
        paper_bgcolor: 'transparent',
        plot_bgcolor: 'transparent',
        font: { color: textColor },
        hovermode: 'closest',
        shapes: [
            { type: 'circle', x0: -1, y0: -1, x1: 1, y1: 1, line: { color: isDark ? '#475569' : '#94a3b8', dash: 'dash', width: 1.5 } },
            { type: 'circle', x0: -0.5, y0: -0.5, x1: 0.5, y1: 0.5, line: { color: isDark ? '#334155' : '#cbd5e1', dash: 'dot', width: 1 } },
            { type: 'line', x0: -1.2, x1: 1.2, y0: 0, y1: 0, line: { color: isDark ? '#334155' : '#cbd5e1', width: 0.8 } },
            { type: 'line', x0: 0, x1: 0, y0: -1.2, y1: 1.2, line: { color: isDark ? '#334155' : '#cbd5e1', width: 0.8 } }
        ],
        legend: { font: { color: textColor, size: 9.5 }, orientation: 'h', y: -0.18, x: 0.5, xanchor: 'center' }
    };

    Plotly.newPlot('circle-plot', [...glycanTraces, traceGenes], layout, { responsive: true, displaylogo: false });
}

function renderCIMHeatmap(pairs) {
    const container = document.getElementById('cim-heatmap');
    if (!container || !pairs) return;

    const isDark = document.documentElement.dataset.theme === 'dark';
    const textColor = isDark ? '#f1f5f9' : '#0f172a';

    const topPairs = pairs.slice(0, 15);
    const mabs = [...new Set(topPairs.map(p => p.mAb))];
    const genes = [...new Set(topPairs.map(p => p.Gene_Symbol))];

    const z = genes.map(g => {
        return mabs.map(m => {
            const match = topPairs.find(p => p.mAb === m && p.Gene_Symbol === g);
            return match ? match.Correlation : 0;
        });
    });

    const trace = {
        z: z,
        x: mabs,
        y: genes,
        type: 'heatmap',
        colorscale: [
            [0.0, '#1d4ed8'],
            [0.5, '#ffffff'],
            [1.0, '#b91c1c']
        ],
        zmin: -1,
        zmax: 1,
        colorbar: {
            title: { text: 'r', font: { color: textColor, size: 11 } },
            tickfont: { color: textColor, size: 10 }
        },
        hovertemplate: '<b>Gene:</b> %{y}<br><b>mAb:</b> %{x}<br><b>r:</b> %{z:.3f}<extra></extra>'
    };

    const layout = {
        title: { text: 'Clustered Cross-Correlation Map (CIM)', font: { size: 13, color: textColor } },
        xaxis: { 
            title: { text: 'Monoclonal Antibodies', font: { size: 11, color: textColor } },
            tickangle: -45, 
            tickfont: { size: 9.5, color: textColor },
            automargin: true
        },
        yaxis: { 
            title: { text: 'Cytoskeletal & Synthase Genes', font: { size: 11, color: textColor } },
            tickfont: { size: 10, color: textColor },
            automargin: true
        },
        margin: { l: 110, r: 30, t: 45, b: 90 },
        paper_bgcolor: 'transparent',
        plot_bgcolor: 'transparent',
        font: { color: textColor }
    };

    Plotly.newPlot('cim-heatmap', [trace], layout, { responsive: true, displaylogo: false });
}

function renderTopPairsTable(pairs) {
    const tbody = document.querySelector('#top-pairs-table tbody');
    if (!tbody || !pairs) return;

    tbody.innerHTML = '';
    pairs.slice(0, 10).forEach(pair => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><strong>${pair.mAb}</strong></td>
            <td><span class="badge badge-primary">${pair.Glycan_Class || 'Unknown'}</span></td>
            <td><code>${pair.Gene_Symbol}</code> (${pair.Gene_ID || ''})</td>
            <td>${pair.Pathway || ''}</td>
            <td style="font-weight:bold; color:${pair.Correlation > 0 ? 'var(--coral)' : 'var(--teal)'}">${pair.Correlation > 0 ? '+' : ''}${pair.Correlation.toFixed(3)}</td>
        `;
        tbody.appendChild(tr);
    });
}

// Safe DOM initialization
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMultiOmicsIntegration);
} else {
    initMultiOmicsIntegration();
}