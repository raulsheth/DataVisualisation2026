 
export const showTooltip = (event, title, body) => {
    d3.select('#tooltip-title').text(title)
    d3.select('#tooltip-body').text(body);
    d3.select('#tooltip')
        .style('display', 'block')
        .style('left', (event.pageX + 12) + 'px')
        .style('top', (event.pageY-28) + 'px');
};

export const moveTooltip = (event) => {
    d3.select('#tooltip')
        .style('left', (event.pageX + 12) + 'px')
        .style('top', (event.pageY-28) + 'px');
};

export const hideTooltip = () => {
    d3.select('#tooltip')
        .style('display', 'none');
};



