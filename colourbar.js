// Adapted from Problem Sheet 4 (to work with my symlog colour scale).
// Generative AI was largely used for all of the gradient calculations.


export const colourbar = (parent, props) => {
  const { 
    colourScale,
    nTicks,
    barWidth,
    barHeight,
    title,
    legendScale,
    selectedMetric
  } = props;

  const legend = parent.selectAll('.legend').data([null]);
  const legendEnter = legend.enter().append('g').attr('class', 'legend');
  const legendMerge = legendEnter.merge(legend);

  const legendRect = legendMerge.selectAll('.legend-rect').data([null]);
  const legendRectEnter = legendRect.enter().append('rect').attr('class', 'legend-rect');
  const legendRectMerge = legendRectEnter.merge(legendRect).attr('width', barWidth).attr('height', barHeight);

  const legendTitle = legendMerge.selectAll('.legend-title').data([title]);
  const legendTitleEnter = legendTitle.enter()
    .append('text')
    .attr('class', 'legend-title')
    .attr('y', -10);

  const metricUnit = {
    'total': 'Mt',
    'perCapita': 't/cap',
    'perGDP': 't/1000$'
  }  

  legendTitleEnter.merge(legendTitle)
    .text(d => d + " (" + metricUnit[selectedMetric] + ")");

  // All code from below this point had significant help from Gen AI 
  // (i.e. all major logic to do with how the gradient is calculated). 
  
  const ticks = Array.from(Array(nTicks).keys())
    .map(i => {
      const t = i / (nTicks - 1);
      return legendScale.invert(t);
    });

  const legendLabels = legendMerge.selectAll('.legend-label').data(ticks);
  const legendLabelsEnter = legendLabels.enter()
    .append('text')
    .attr('class', 'legend-label')
    .attr('text-anchor', 'middle')
    .attr('y', 27.5);

  legendLabelsEnter.merge(legendLabels)
    .attr('x', d => legendScale(d) * barWidth)
    .text(d => Math.round(d * 10) / 10);

  const nStops = 30;
  const legendStops = Array.from(Array(nStops).keys()).map(i => {
    const t = i / (nStops - 1);
    const value = legendScale.invert(t);
    return {
      color: colourScale(value),
      offset: (t * 100) + '%'
    };
  });

  const svg = d3.select(parent.node().ownerSVGElement);

  const defs = svg.selectAll('defs').data([null]);
  const defsEnter = defs.enter().append('defs');
  const defsMerge = defsEnter.merge(defs);

  const linearGradient = defsMerge.selectAll('#legend-gradient').data([null]);
  const linearGradientEnter = linearGradient.enter()
    .append('linearGradient')
    .attr('id', 'legend-gradient')
    .attr('x1', '0%')
    .attr('x2', '100%')
    .attr('y1', '0%')
    .attr('y2', '0%');
  const linearGradientMerge = linearGradientEnter.merge(linearGradient);

  const stops = linearGradientMerge.selectAll('stop').data(legendStops);
  const stopsEnter = stops.enter().append('stop');

  stopsEnter.merge(stops)
    .attr('offset', d => d.offset)
    .attr('stop-color', d => d.color);

  legendRectMerge.attr('fill', 'url(#legend-gradient)');
}

