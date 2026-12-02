import {loadAndProcessData} from './loadAndProcessData.js';
import {buttonGroup} from './buttonGroup.js';
import {choroplethMap} from './choroplethMap.js';
import {treeMap} from './treeMap.js';
import {colourbar} from './colourbar.js';

const mapSVG = d3.select('#map-svg');
const treemapSVG = d3.select('#treemap-svg');
const graphTitle = d3.select('#graph-title');
const treemapNote = d3.select('#treemap-note');

let countries;
let countryCode;
let totalData;
let sectorData;
let years;
let sectors;

let selectedYear;
let selectedMetric = 'total';
let selectedIndustry = 'All Sectors';
let mapHoveredCountry = null;
let treeMapHoveredCountry = null;
let pinnedCountries = new Set();

const metricOptions = ['total', 'perCapita', 'perGDP'];
const metricLabels = {total: 'Total Emissions', perCapita: 'Emissions per Capita', perGDP: 'Emissions per GDP'};

let industryOptions; 



const sectorColour = d3.scaleOrdinal()
    .domain(['Agriculture', 'Buildings', 'Fuel Exploitation', 'Industrial Combustion', 'Power Industry', 'Processes', 'Transport', 'Waste'])
    .range(['#59a14f', '#4e79a7', '#ff9da7', '#f28e2c', '#e15759', '#af7aa1', '#76b7b2', '#bab0ab']); // Tableau 10, manually done for better semantic mapping
    
// Descriptions for all the industries
const industryFunction = (industry) =>{
    const industryDescriptions = {
        'Agriculture': 'Agricultural soils, crop residues burning, enteric fermentation, manure management, indirect N2O emissions from agriculture.',				
        'Buildings': 'Small scale non-industrial stationary combustion.',
        'Fuel Exploitation': 'Production, transformation and refining of fuels.',
        'Industrial Combustion': 'Combustion for industrial manufacturing.',
        'Power Industry': 'Power and heat generation plants (public & autoproducers).',
        'Processes': 'Industrial processes (e.g. emissions from the production of cement, iron and steel, aluminum, chemicals, solvents, etc.)',
        'Transport': 'Mobile combustion (road & rail & ship & aviation).',
        'Waste': 'Solid waste disposal and waste water treatment.'				
        }
    return industryDescriptions[industry];
}

// Interactivity Functions

const togglePinnedCountry = code => {
    if (pinnedCountries.has(code)){
        pinnedCountries.delete(code);
        updateVis();
    }
    else{
        pinnedCountries.add(code);
        updateVis();
    }
}

const setMapHoveredCountry = code => { 
    mapHoveredCountry = code;
    updateVis();
};

const clearMapHoveredCountry = () => {
    mapHoveredCountry = null;
    updateVis();
};

const setTreeMapHoveredCountry = code => { 
    treeMapHoveredCountry = code;
    updateVis();
};

const clearTreeMapHoveredCountry = () => {
    treeMapHoveredCountry = null;
    updateVis();
};

// Formats numbers according to metric

const metricConfig = (metric, value) => {
    if (metric === 'total') {
        return d3.format('.1f')(value) + ' Mt';
    }
    else if (metric === 'perCapita') {
        return d3.format('.2f')(value) + ' t/cap';
    }
    else {
        return d3.format('.3f')(value) + ' t/1000$';
    }
}

// Gets rows based on what options are elected
// Partially helped by Gen AI
const getCurrentRows = () => { 
    let rows;
    if (selectedIndustry === 'All Sectors'){
        rows = totalData
            .filter(d => d.year === selectedYear)
            .map(d => ({
                code: d.country_code,
                country: d.country,
                value: selectedMetric === 'total' ? d.total_mt : (selectedMetric === 'perCapita' ? d.per_capita_t_per_cap : d.per_gdp_t_per_kusd),
                share: d.country_share_world_total_pct
            }))
            .filter(d => !isNaN(d.value) && d.value > 0);
    }
    else{
        rows = sectorData
            .filter(d => d.year === selectedYear && d.sector === selectedIndustry)
            .map(d => ({
                code: d.country_code,
                country: d.country,
                value:
                    selectedMetric === 'total'
                        ? d.sector_total
                        : selectedMetric === 'perCapita'
                        ? d.sector_per_capita
                        : d.sector_per_gdp,
                share:
                    selectedMetric === 'total'
                        ? d.sector_share_world_emissions_in_sector_pct
                        : null
            }))
            .filter(d => !isNaN(d.value) && d.value > 0);
    }
    return rows;
};

const getGraphTitle = () => {
    return selectedIndustry + " - " + metricLabels[selectedMetric] + " in " + selectedYear;
}


const getExtent = (industry, metric) => {
    if (industry === 'All Sectors'){
        if (metric === 'total') {
            return d3.extent(totalData, d => d.total_mt);
        }
        else if (metric === 'perCapita') {
            return d3.extent(totalData, d => d.per_capita_t_per_cap);
        }
        else if (metric === 'perGDP') {
            return d3.extent(totalData, d => d.per_gdp_t_per_kusd);
        }
    }
    else{
        const rows = sectorData.filter(d => d.sector === industry);
        if (metric === 'total') {
            return d3.extent(rows, d => d.sector_total);
        }
        else if (metric === 'perCapita') {
            return d3.extent(rows, d => d.sector_per_capita);
        }
        else if (metric === 'perGDP') {
            return d3.extent(rows, d => d.sector_per_gdp);
        }

    }
}





// Colour Palette function
const getColours = () => {
    const [min, max] = getExtent(selectedIndustry, selectedMetric);
    const constants = {total: 30, perCapita: 0.2, perGDP: 0.01} 
    let interpolator;


    let valueScale = d3.scaleSymlog()
        .constant(constants[selectedMetric])
        .domain([min, max])
        .range([0, 1]);

    

    // All Sectors    
    if (selectedIndustry === 'All Sectors'){
        if (selectedMetric == 'total'){
            valueScale = d3.scaleSymlog()
                .constant(constants[selectedMetric])
                .domain([min, max])
                .range([0, 0.95]); // Makes the highest values a little bit less harsh
            interpolator = d3.piecewise(d3.interpolateLab, ['#f3eee4', '#c87a4a', '#3d1d3d']); // Based on Inferno
        }

        else if (selectedMetric === 'perCapita'){
            interpolator = d3.piecewise(d3.interpolateLab, ['#2164c3', '#f7f3ee', '#d02e2b']);
        }

        else if (selectedMetric === 'perGDP'){
            interpolator = d3.piecewise(d3.interpolateLab, ['#7036c7', '#f7f3ee', '#f88615']);
        }

        
    }
    else{

        // Darker and Lighter Colours provided by Gen AI
        const sectorLight = {
            'Agriculture': '#f5faf4',				
            'Buildings': '#f2f6fb',
            'Fuel Exploitation': '#fef5f6',
            'Industrial Combustion': '#fef7f0',
            'Power Industry': '#fbe8e8',
            'Processes': '#f8f4f7',
            'Transport': '#f3faf9',
            'Waste': '#f0edeb'				
        }
        const sectorDark = {
            'Agriculture': '#2d5028',				
            'Buildings': '#1a3454',
            'Fuel Exploitation': '#802030',
            'Industrial Combustion': '#7a3a08',
            'Power Industry': '#6a1a1c',
            'Processes': '#4a2842',
            'Transport': '#2a4e4c',
            'Waste': '#4a4540'				
        }
        const sectorBaseColour = sectorColour(selectedIndustry);
        const sectorDarkColour = sectorDark[selectedIndustry];
        interpolator = d3.piecewise(d3.interpolateLab, [sectorLight[selectedIndustry], sectorBaseColour, sectorDarkColour]);
    }

    const colourScale = value => interpolator(valueScale(value));

    return {
        colourScale,
        legendScale: d3.scaleSymlog().constant(constants[selectedMetric]).domain([min, max])
    };
}

const updateVis = () => {

    graphTitle.text(getGraphTitle());


    // Separates when a country is hovered on the choropleth map and when it's hovered on the treemap
    // so that it doesn't automatically expand the treemap node when the user hovers over 
    // the country on the choropleth map.
    const highlightedCountry = treeMapHoveredCountry || mapHoveredCountry;

    buttonGroup(d3.select('#year-buttons'), {
        options: years,
        selectedOption: selectedYear,
        onOptionSelected: option => {
            console.log(d3.schemeTableau10);
            selectedYear = option;
            updateVis();
        }
    });

    buttonGroup(d3.select('#metric-buttons'), {
        options: metricOptions,
        selectedOption: selectedMetric,
        onOptionSelected: option => {
            selectedMetric = option;
            updateVis();
        },
        labelFunction: d => metricLabels[d]
    });

    buttonGroup(d3.select('#industry-buttons'), {
        options: industryOptions,
        selectedOption: selectedIndustry,
        onOptionSelected: option => {
            selectedIndustry = option;
            if (selectedIndustry !== 'All Sectors'){
                pinnedCountries.clear();
            }
            updateVis();
        },
        industryFunction
    });
    
    const currentRows = getCurrentRows(); // Ensures update to years and metric everytime button is pressed
    const colourSystem = getColours();
    const rowByCode = new Map(currentRows.map(d => [d.code, d]));

    const fillColour = code => {
        const row = rowByCode.get(code);
        return row ? colourSystem.colourScale(row.value) : '#eeeeee';
    };

    choroplethMap(mapSVG, {
        countries,
        rowByCode,
        width: +mapSVG.attr('width'),
        height: +mapSVG.attr('height'),
        fillColour,
        hoveredCountry: highlightedCountry,
        setHoveredCountry: setMapHoveredCountry,
        clearHoveredCountry: clearMapHoveredCountry,
        metricLabel: metricLabels[selectedMetric],
        formatMetric: d => metricConfig(selectedMetric, d),
        selectedMetric
    })

    treeMap(treemapSVG, {
        currentRows,
        width: +treemapSVG.attr('width'),
        height: +treemapSVG.attr('height'),
        fillColour,
        selectedIndustry,
        sectorData,
        sectorColour,
        hoveredCountry: highlightedCountry,
        mapHoveredCountry,
        treeMapHoveredCountry,
        setHoveredCountry: setTreeMapHoveredCountry,
        clearHoveredCountry: clearTreeMapHoveredCountry,
        selectedYear,
        selectedMetric,
        metricConfig,
        metricLabels,
        pinnedCountries,
        togglePinnedCountry
    })

    if(selectedIndustry === 'All Sectors'){
        treemapNote.style('display', 'block')
            .text('Hover for sector breakdown. Click to pin or unpin breakdown. Zoom in to see smaller nodes.');
    }
    else{
        treemapNote.style('display', 'none');
    }
    

    const legendGroup = mapSVG.selectAll('.colourbar-group').data([null]);
    const legendGroupEnter = legendGroup.enter()
        .append('g')
        .attr('class', 'colourbar-group');

    const legendGroupMerge = legendGroupEnter.merge(legendGroup)
        .attr('transform', 'translate(10,400)');

    colourbar(legendGroupMerge, {
        colourScale: colourSystem.colourScale,
        legendScale: colourSystem.legendScale,
        nTicks: 3,
        barWidth: 160,
        barHeight: 12,
        title: metricLabels[selectedMetric],
        selectedMetric
    })
}

loadAndProcessData().then(loadedData => {
        countries = loadedData.countries;
        countryCode = loadedData.countryCode;
        totalData = loadedData.totalData;
        sectorData = loadedData.sectorData;
        years = loadedData.years;
        sectors = loadedData.sectors;
        industryOptions = ['All Sectors', ...sectors];
        selectedYear = d3.max(years);

        updateVis();
});


