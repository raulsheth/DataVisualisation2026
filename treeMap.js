import {showTooltip, moveTooltip, hideTooltip} from './tooltip.js';


export const treeMap = (parent, props) => {
    const {
        currentRows,
        width,
        height,
        fillColour,
        selectedIndustry,
        sectorData,
        sectorColour,
        hoveredCountry,
        mapHoveredCountry,
        treeMapHoveredCountry,
        setHoveredCountry,
        clearHoveredCountry,
        selectedYear,
        selectedMetric,
        metricConfig,
        metricLabels,
        pinnedCountries,
        togglePinnedCountry,
    } = props;

    // Gets sector data needed for the sector breakdown mini treemap 
    const getSectorRowsForCountry = (sectorData, code, selectedYear, selectedMetric) => {
        return sectorData
            .filter(d => d.year === selectedYear && d.country_code === code)
            .map(d => ({
                country: d.country,
                sector: d.sector,
                value:
                    selectedMetric === 'total'
                    ? d.sector_total
                    : selectedMetric === 'perCapita'
                    ? d.sector_per_capita
                    : d.sector_per_gdp,
                share: d.sector_share_country_total_emissions_pct
            }))
            .filter(d => !isNaN(d.value) && d.value > 0)
            .sort((a,b) => b.value - a.value);
    }

    const transition = d3.transition().duration(500).ease(d3.easeCubicOut);

    const hierarchy = {
        name: "root",
        children: currentRows.map(d => ({...d, name:d.country})) 
    }

    const treeData = d3.hierarchy(hierarchy)
        .sum(d => d.value)
        .sort((a,b) => b.value - a.value);
    
    d3.treemap()
        .size([width-25, height-20])
        .paddingInner(2)
        .round(true)(treeData);

    // Set of all countries with expanded sector breakdown    
    const activeMiniCountries = new Set(pinnedCountries);
    if (selectedIndustry === 'All Sectors' && treeMapHoveredCountry && !activeMiniCountries.has(treeMapHoveredCountry)){
        activeMiniCountries.add(treeMapHoveredCountry);
    }

    const drawMiniTreemap = (miniGroup, sectorRows, sectorColour, tileWidth, tileHeight) => {
        const miniHierarchy = {
            name: "root",
            children: sectorRows}
        
        const miniTreeData = d3.hierarchy(miniHierarchy)
            .sum(d => d.value)
            .sort((a,b) => b.value - a.value);

        d3.treemap()
            .size([tileWidth, tileHeight])
            .paddingInner(0)
            .round(false)(miniTreeData);

        const miniNodes = miniGroup.selectAll('.mini-node')
            .data(miniTreeData.leaves(), d => d.data.sector);

        const miniNodesEnter = miniNodes.enter()
            .append('g')
            .attr('class', 'mini-node')
            .attr('opacity', 0)

        miniNodesEnter.append('rect');
        miniNodesEnter.append('text').attr('class', 'mini-label');
        miniNodesEnter.append('text').attr('class', 'mini-share');

        const sectorAbbreviations = {
            'Agriculture': 'AGR',
            'Buildings': 'BLD',
            'Fuel Exploitation': 'FEX',
            'Industrial Combustion': 'IND',
            'Power Industry': 'POW',
            'Processes': 'PRC',
            'Transport': 'TRN',
            'Waste': 'WST'
        }

        const miniNodesMerged = miniNodesEnter.merge(miniNodes);

        miniNodesMerged
            .transition(transition)
            .attr('opacity', 1)
            .attr('transform', d => `translate(${d.x0}, ${d.y0})`)

        // Draw nodes for mini treemap   
        miniNodesMerged.select('rect')
            .on('mouseover', (event, d) => {
                let body = d.data.sector + " " + metricLabels[selectedMetric] + ": " + metricConfig(selectedMetric, d.data.value);
                body += '\n' + d.data.sector + " Share: " + d3.format('.1f')(d.data.share) + '%';
                showTooltip(event, d.data.country, body)

            })
            .on('mousemove', moveTooltip)
            .on('mouseout', () => {
                hideTooltip();
            })

            .transition(transition)
            .attr('width', d => Math.max(0, d.x1 - d.x0))
            .attr('height', d => Math.max(0, d.y1 - d.y0))
            .attr('fill', d => sectorColour(d.data.sector))
            .attr('stroke', '#ffffff')
            .attr('stroke-width', d => {
                const minSide = Math.min(d.x1 - d.x0, d.y1 - d.y0);
                return minSide*0.015 // Scales stroke with node size, similar logic used throughout for other attributes
            })


        
        miniNodesMerged.select('.mini-label')
            .transition(transition)
            .attr('x', d => ((d.x1-d.x0)/2))
            .attr('y', d => {
                const h = d.y1-d.y0
                return (h/2) - (h*0.08)
            })
            .attr('text-anchor', 'middle')
            .style('font-size', d => {
                const minSide = Math.min(d.x1 - d.x0, d.y1 - d.y0);
                return `${minSide * 0.16}px`; 
            })
            .text(d => sectorAbbreviations[d.data.sector]);
        
        miniNodesMerged.select('.mini-share')
            .transition(transition)
            .attr('x', d => ((d.x1-d.x0)/2))
            .attr('y', d => {
                const h = d.y1-d.y0
                return (h/2) + (h*0.08)
            })
            .attr('text-anchor', 'middle')
            .style('font-size', d => {
                const minSide = Math.min(d.x1 - d.x0, d.y1 - d.y0);
                return `${minSide * 0.15}px`; 
            })
            .text(d => d3.format('.0f')(d.data.share) + "%");
            

        miniNodes.exit().remove();        
    }   
    
    const zoomLayer = parent.selectAll('.treemap-zoom-layer').data([null]);
    const zoomLayerEnter = zoomLayer.enter().append('g').attr('class', 'treemap-zoom-layer');
    const zoomLayerMerge = zoomLayerEnter.merge(zoomLayer);

    const nodeGroups = zoomLayerMerge.selectAll('.treemap-node')
        .data(treeData.leaves(), d => d.data.code);
    const nodeGroupsEnter = nodeGroups.enter()
        .append('g').attr('class', 'treemap-node')

    
    nodeGroupsEnter.append('rect');
    nodeGroupsEnter.append('text').attr('class', 'treemap-label');
    nodeGroupsEnter.append('text').attr('class', 'treemap-share');
    nodeGroupsEnter.append('g').attr('class', 'mini-treemap');


    const nodeMerge = nodeGroupsEnter.merge(nodeGroups)
        .attr('transform', d => `translate(${d.x0}, ${d.y0})`);

    // Avoids an intrusive black stroke when the sector breakdown mini treemap is being shown   
    const hovered = selectedIndustry !== 'All Sectors' ? (treeMapHoveredCountry || mapHoveredCountry) : mapHoveredCountry;

    // Draw nodes for main treemap
    nodeMerge.select('rect')
        .transition(transition)
        .attr('width', d => d.x1 - d.x0)
        .attr('height', d => d.y1 - d.y0)
        .attr('fill', d => fillColour(d.data.code))
        .attr('stroke', d => d.data.code === hovered ? '#111827' : '#ffffff')
        .attr('stroke-width', d => d.data.code === hovered ? 4 : 0)
        .attr('opacity', d => {
          if(!hoveredCountry) return 1;
          return d.data.code === hoveredCountry ? 1 : 0.5;
        });


    
    nodeMerge.select('.treemap-label')
        .transition(transition)
        .attr('x', d => ((d.x1-d.x0)/2))
        .attr('y', d => {
            if (selectedMetric !== 'total'){
               return ((d.y1-d.y0)/2)
            }
            const h = d.y1-d.y0
            return (h/2) - (h*0.08)
        })
        .attr('text-anchor', 'middle')
        .style('font-size', d => {
            const minSide = Math.min(d.x1 - d.x0, d.y1 - d.y0);
            return `${minSide * 0.15}px`; 
        })
        .style('display', d => {
            if (selectedIndustry === 'All Sectors' && activeMiniCountries.has(d.data.code)){
                return 'none';
            }
            return null;
        })
        .text(d => d.data.code);
    
    nodeMerge.select('.treemap-share')
        .transition(transition)
        .attr('x', d => ((d.x1-d.x0)/2))
        .attr('y', d => {
            const h = d.y1-d.y0
            return (h/2) + (h*0.08)
        })
        .attr('text-anchor', 'middle')
        .style('font-size', d => {
            const minSide = Math.min(d.x1 - d.x0, d.y1 - d.y0);
            return `${minSide * 0.16}px`; 
        })
        .style('display', d => {
            if (selectedIndustry === 'All Sectors' && activeMiniCountries.has(d.data.code)){
                return 'none';
            }
            if (selectedMetric !== 'total'){
                return 'none';
            }
            return null;
        })
        .text(d => d.data.share > 0.1 ? d3.format('.1f')(d.data.share) + "%" : d3.format('.2f')(d.data.share) + "%" );

    // Function that allows for zoom in on select and zoom out on deselect   
    const zoomIntoNode = (d) => {
        const currentZoom = d3.zoomTransform(parent.node());
        const nodeWidth = d.x1 - d.x0;
        const nodeHeight = d.y1 - d.y0;

        // Zoom maths provided by Gen AI on prompt
        const targetScale = (0.9/Math.max(nodeWidth / width, nodeHeight / height));
        const alreadyZoomed = Math.abs(currentZoom.k - targetScale) < 0.2;
        const transform = alreadyZoomed
            ? d3.zoomIdentity
            : d3.zoomIdentity
                .translate(
                    width / 2 - targetScale * (d.x0 + nodeWidth / 2),
                    height / 2 - targetScale * (d.y0 + nodeHeight / 2)
                )
                .scale(targetScale);
       
        // Avoids zooming in if the country is being deselected  
        if(!(!alreadyZoomed && pinnedCountries.has(d.data.code))){
            parent.transition().duration(750).call(zoom.transform, transform);
        }        
        return;
    }

    // Handle interactions
    nodeMerge
        .on('mouseenter', (event, d) => {
            setHoveredCountry(d.data.code);
            if (selectedIndustry !== 'All Sectors'){
                let body = selectedIndustry + " " + metricLabels[selectedMetric] + " : " + metricConfig(selectedMetric, d.data.value); 
                showTooltip(event, d.data.country, body)

            }
        })
        .on('mousemove', () => {
            if (selectedIndustry !== 'All Sectors'){
                moveTooltip();
            }

        })
        .on('mouseleave', () => {
            clearHoveredCountry();
            if (selectedIndustry !== 'All Sectors'){
                hideTooltip();
            }
        })
        .on('click', (event, d) => {
            if (selectedIndustry !== 'All Sectors') return;
            zoomIntoNode(d);      
            togglePinnedCountry(d.data.code);

        });
    
    // Fixed by Gen AI. 
    nodeMerge.select('.mini-treemap')
        .each(function(d) {

            const miniGroup = d3.select(this);
            
            if(!activeMiniCountries.has(d.data.code)){
                miniGroup.selectAll('*').remove();
                return;
            }

            const sectorRows = getSectorRowsForCountry(sectorData, d.data.code, selectedYear, selectedMetric);

            drawMiniTreemap(
                miniGroup,
                sectorRows,
                sectorColour,
                d.x1 - d.x0,
                d.y1 - d.y0
            )

        });


    nodeGroups.exit().remove();

    const zoom = d3.zoom()
        .scaleExtent([1,100])
        .translateExtent([[0,0], [width, height]])
        .on('zoom', event => {
            zoomLayerMerge.attr('transform', event.transform);
        })
    
    
    parent.call(zoom);

}
