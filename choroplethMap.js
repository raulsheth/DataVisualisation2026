import {showTooltip, moveTooltip, hideTooltip} from './tooltip.js';


export const choroplethMap = (parent, props) => {
    const {
        countries, 
        rowByCode, 
        width, 
        height,
        fillColour,
        hoveredCountry,
        setHoveredCountry,
        clearHoveredCountry,
        metricLabel,
        formatMetric,
        selectedMetric
    } = props;

    const transition = d3.transition().duration(500).ease(d3.easeCubicOut);

    // Removes Antarctica as no data has been provided for it, implementation of this provided by Gen AI
    const countriesNoAntarctica = { 
      type: 'FeatureCollection',
      features: countries.features.filter(d => d.properties.adm0_a3 !== 'ATA')
    }

    const projection = d3.geoMercator().fitSize([width, height], countriesNoAntarctica);
    const pathGenerator = d3.geoPath().projection(projection);

    const zoomLayer = parent.selectAll('.map-zoom-layer').data([null]);
    const zoomLayerEnter = zoomLayer.enter().append('g').attr('class', 'map-zoom-layer');
    const zoomLayerMerge = zoomLayerEnter.merge(zoomLayer);
    
    const hoverPath =  zoomLayerMerge.selectAll('.hover-country').data([countriesNoAntarctica.features.find(d => d.properties.adm0_a3 === hoveredCountry)]);
    const hoverPathEnter = hoverPath.enter().append('path').attr('class', 'hover-country');

    const countryPaths = zoomLayerMerge.selectAll('.country').data(countriesNoAntarctica.features);
    const countryPathsEnter = countryPaths.enter().append('path').attr('class', 'country');


    // Have hovered countries drawn separately so as to 'elevate' them visually 
    // (otherwise their thicker strokes mesh with the thinner, white strokes of unselected countries). 
    hoverPathEnter.merge(hoverPath)
      .interrupt()
      .attr('d', pathGenerator)
      .attr('fill', 'none')
      .attr('stroke', '#000000')
      .attr('stroke-width', 0)
      .raise()
      .transition(transition)
      .attr('stroke-width', 1.25);

    countryPathsEnter.merge(countryPaths)
        .attr('d', pathGenerator)
        .transition(transition)
        .attr('fill', d => fillColour(d.properties.adm0_a3))
        .attr('stroke', '#ffffff')
        .attr('stroke-width', 0.5)
        .attr('opacity', d => {
          if(!hoveredCountry) return 1;
          return d.properties.adm0_a3 === hoveredCountry ? 1 : 0.5;
        });

    countryPathsEnter.merge(countryPaths)
        .on('mouseover', (event, d) => {
          const row = rowByCode.get(d.properties.adm0_a3);
          setHoveredCountry(row.code);

          let body = metricLabel + ': ' + formatMetric(row.value);
          if (selectedMetric === 'total') {
            body += '\nShare of world total: ' + d3.format('.1f')(row.share) + '%';
          }
          showTooltip(event, row.country, body)

        })
        .on('mousemove', moveTooltip)
        .on('mouseout', () => {
          clearHoveredCountry();
          hideTooltip();
        })
    
    countryPaths.exit().remove();
        

    const zoom = d3.zoom()
        .scaleExtent([1,10])
        .translateExtent([[0,0], [width, height]])
        .on('zoom', event => zoomLayerMerge.attr('transform', event.transform));

    parent.call(zoom);
}
